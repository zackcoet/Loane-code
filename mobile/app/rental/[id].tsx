/**
 * One rental, from either side.
 *
 * The same screen serves the renter and the lender — what changes is
 * which buttons appear, which is decided by the status and by which side
 * you are on. One screen means the two can never tell different stories
 * about the same booking.
 */

import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  BOOKING_STATUS_LABELS,
  PLATFORM_FEE_BPS,
  REQUEST_EXPIRY_HOURS,
  RETURN_DISPUTE_WINDOW_HOURS,
  RETURN_PROBLEMS,
  RETURN_PROBLEM_LABELS,
  campusToday,
  canRecordReturn,
  color,
  controls,
  formatCents,
  formatRange,
  formatShortDate,
  radius,
  returnUnlocksOn,
  spacing,
  type Booking,
  type ImageRef,
} from '@loane/shared';
import { Avatar } from '../../src/components/Avatar';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { EmptyState } from '../../src/components/EmptyState';
import { Header } from '../../src/components/Header';
import { Screen } from '../../src/components/Screen';
import { Text } from '../../src/components/Text';
import { useAuth } from '../../src/auth/AuthProvider';
import { useBooking } from '../../src/hooks/useBookings';
import {
  cancelBooking,
  confirmReceipt,
  confirmReturn,
  flagReturnProblem,
  recordDropoff,
  respondToBooking,
} from '../../src/firebase/callables';
import { callableErrorMessage } from '../../src/firebase/errors';
import { pickPhoto, uploadBookingPhoto } from '../../src/lib/photo';
import { logEvent } from '../../src/analytics/events';
import { useOpenChat } from '../../src/hooks/useOpenChat';
import { ReviewSheet } from '../../src/components/ReviewSheet';
import { ReportSheet } from '../../src/components/ReportSheet';
import { HandoffPhotosSheet } from '../../src/components/HandoffPhotosSheet';

export default function RentalScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { booking, loading } = useBooking(id);
  const [busy, setBusy] = useState(false);
  const chat = useOpenChat();
  const [reviewing, setReviewing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [photoSheet, setPhotoSheet] = useState<'dropoff' | 'return' | null>(null);

  if (loading) {
    return (
      <Screen flush>
        <Header title="Rental" onBack={() => router.back()} />
        <View style={styles.loading}>
          <ActivityIndicator color={color.icon.default} />
        </View>
      </Screen>
    );
  }

  if (!booking) {
    return (
      <Screen flush>
        <Header title="Rental" onBack={() => router.back()} />
        <EmptyState title="Not found" body="We couldn't find that rental." />
      </Screen>
    );
  }

  const isLender = booking.lenderUid === profile?.uid;
  const them = isLender ? booking.renter : booking.lender;
  // The renter's return photos open on the rental's last day, on the
  // campus calendar. The server enforces the same rule.
  const returnUnlocked = canRecordReturn(booking.endDate, campusToday());

  const submitHandoffPhotos = async (photos: ImageRef[]) => {
    try {
      if (photoSheet === 'dropoff') {
        await recordDropoff({ bookingId: booking.id, photos });
        logEvent('rental_handoff', {
          surface: 'other',
          targetType: 'booking',
          targetId: booking.id,
        });
      } else {
        await confirmReturn({ bookingId: booking.id, photos });
        logEvent('rental_returned', {
          surface: 'other',
          targetType: 'booking',
          targetId: booking.id,
        });
      }
      setPhotoSheet(null);
    } catch (err) {
      Alert.alert('Loane', callableErrorMessage(err, 'Could not save that. Try again.'));
      throw err;
    }
  };

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      Alert.alert('Loane', callableErrorMessage(err, `Could not ${label}. Try again.`));
    } finally {
      setBusy(false);
    }
  };

  const askPhoto = async (): Promise<ImageRef | null> => {
    const source = await new Promise<'camera' | 'library' | null>((resolve) => {
      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
          { options: ['Cancel', 'Take a photo', 'Choose from library'], cancelButtonIndex: 0 },
          (i) => resolve(i === 1 ? 'camera' : i === 2 ? 'library' : null),
        );
      } else {
        Alert.alert('Add a photo', undefined, [
          { text: 'Take a photo', onPress: () => resolve('camera') },
          { text: 'Choose from library', onPress: () => resolve('library') },
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        ]);
      }
    });
    if (!source || !profile) return null;
    const picked = await pickPhoto(source, 'free');
    if (!picked) return null;
    return uploadBookingPhoto(profile.uid, booking.id, picked, Date.now());
  };

  /**
   * Cancelling asks why, because the other person is left without a
   * dress or without a renter and deserves a reason.
   *
   * Preset reasons rather than a free-text box: Alert.prompt is iOS-only,
   * and a tap is easier than typing when you are cancelling on the way
   * out the door.
   */
  const onCancel = () => {
    const reasons = [
      'My plans changed',
      isLender ? 'It is no longer available' : 'I found something else',
      'We could not agree on a handoff',
      'Something else',
    ];

    const choose = (index: number) => {
      const reason = reasons[index];
      if (!reason) return;
      void run('cancel', async () => {
        await cancelBooking({ bookingId: booking.id, reason });
        logEvent('rental_cancelled', {
          surface: 'other',
          targetType: 'booking',
          targetId: booking.id,
        });
      });
    };

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Keep it', ...reasons],
          cancelButtonIndex: 0,
          title: 'Cancel this rental?',
          message: 'They will be told why.',
        },
        (i) => {
          if (i > 0) choose(i - 1);
        },
      );
    } else {
      Alert.alert('Cancel this rental?', 'They will be told why.', [
        ...reasons.map((reason, i) => ({ text: reason, onPress: () => choose(i) })),
        { text: 'Keep it', style: 'cancel' as const },
      ]);
    }
  };

  const onFlagProblem = () => {
    const options = RETURN_PROBLEMS.map((p) => RETURN_PROBLEM_LABELS[p]);
    const choose = async (index: number) => {
      const problem = RETURN_PROBLEMS[index];
      if (!problem) return;
      const photo = await askPhoto();
      if (!photo) {
        Alert.alert('Loane', 'A photo is needed to report a problem.');
        return;
      }
      await run('report that', async () => {
        await flagReturnProblem({
          bookingId: booking.id,
          problem,
          note: RETURN_PROBLEM_LABELS[problem],
          photos: [photo],
        });
        logEvent('rental_disputed', {
          surface: 'other',
          targetType: 'booking',
          targetId: booking.id,
        });
      });
    };

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Cancel', ...options], cancelButtonIndex: 0, title: 'What went wrong?' },
        (i) => {
          if (i > 0) void choose(i - 1);
        },
      );
    } else {
      Alert.alert('What went wrong?', undefined, [
        ...RETURN_PROBLEMS.map((p, i) => ({
          text: RETURN_PROBLEM_LABELS[p],
          onPress: () => void choose(i),
        })),
        { text: 'Cancel', style: 'cancel' as const },
      ]);
    }
  };

  return (
    <Screen flush>
      <Header title={BOOKING_STATUS_LABELS[booking.status]} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <StatusBanner booking={booking} isLender={isLender} />

        <Card
          style={styles.piece}
          onPress={() =>
            router.push({ pathname: '/listing/[id]', params: { id: booking.listingId } })
          }
          accessibilityLabel={`Open ${booking.listing.name}`}
        >
          {booking.listing.coverUrl ? (
            <Image
              source={{ uri: booking.listing.coverUrl }}
              style={styles.cover}
              resizeMode="cover"
            />
          ) : null}
          <View style={styles.pieceText}>
            <Text numberOfLines={1}>{booking.listing.name}</Text>
            {booking.startDate && booking.endDate ? (
              <Text variant="bodySmall" tone="secondary">
                {formatRange({ startDate: booking.startDate, endDate: booking.endDate })}
              </Text>
            ) : null}
          </View>
        </Card>

        <Card
          style={styles.person}
          onPress={() =>
            void chat.open(isLender ? booking.renterUid : booking.lenderUid, {
              bookingId: booking.id,
            })
          }
          accessibilityLabel={`Message @${them.username}`}
        >
          <Avatar url={them.photoUrl} name={them.displayName} size={44} />
          <View style={styles.personText}>
            <Text variant="caption" tone="muted">
              {isLender ? 'Renting to' : 'Renting from'}
            </Text>
            <Text>@{them.username}</Text>
          </View>
          <Text variant="caption" tone="muted">
            Message
          </Text>
        </Card>

        {booking.renterMessage ? (
          <Card style={styles.block}>
            <Text variant="label">Her message</Text>
            <Text style={styles.blockBody}>{booking.renterMessage}</Text>
          </Card>
        ) : null}

        {/*
          TWO DIFFERENT SUMS, because the two people are not paying and
          receiving the same thing.

          The renter pays the listed price (plus cleaning, if the lender
          charges it) and NOTHING ELSE. Loane's cut comes out of the
          lender's side, so showing a renter a "Loane fee" shows her a
          charge she is not paying.

          The lender sees what actually lands in her account: the rental
          less Loane's 20%, plus any cleaning fee in full — cleaning
          reimburses a dry-clean she really pays for, so we take nothing
          from it.
        */}
        <Card style={styles.block}>
          <Text variant="label">{isLender ? 'What you earn' : 'What it costs'}</Text>
          <View style={styles.breakdown}>
            <Line label="Rental" value={formatCents(booking.amounts.baseCents)} />
            {booking.amounts.cleaningFeeCents > 0 ? (
              <Line label="Cleaning" value={formatCents(booking.amounts.cleaningFeeCents)} />
            ) : null}
            {isLender ? (
              <>
                <Line
                  label={`Loane fee (${PLATFORM_FEE_BPS / 100}%)`}
                  value={`-${formatCents(booking.amounts.platformFeeCents)}`}
                />
                <Line
                  label="Your payout"
                  value={formatCents(booking.amounts.lenderPayoutCents)}
                  strong
                />
              </>
            ) : (
              <Line label="Total" value={formatCents(booking.amounts.renterTotalCents)} strong />
            )}
          </View>
          <Text variant="caption" tone="muted" style={styles.blockBody}>
            Loane isn&apos;t taking payments yet. Settle this between yourselves.
          </Text>
        </Card>

        {booking.handoff.dropoffPhotos.length > 0 || booking.handoff.returnPhotos.length > 0 ? (
          <Card style={styles.block}>
            <Text variant="label">Condition photos</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoRow}>
              {photoRecord(booking).map((p) => (
                <View key={p.photo.path} style={styles.photoCell}>
                  <Image source={{ uri: p.photo.url }} style={styles.photo} />
                  <Text variant="caption" tone="muted" style={styles.photoLabel} numberOfLines={2}>
                    {p.label}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </Card>
        ) : null}

        {booking.returnProblem ? (
          <Card style={[styles.block, styles.problem]}>
            <Text variant="label">Problem reported</Text>
            <Text style={styles.blockBody}>{booking.returnProblem.note}</Text>
            <Text variant="caption" tone="muted">
              Loane is reviewing this.
            </Text>
          </Card>
        ) : null}

        {/* --- What this person can do right now --------------------- */}
        <View style={styles.actions}>
          {booking.status === 'requested' && isLender ? (
            <>
              <Button
                label="Accept"
                loading={busy}
                onPress={() =>
                  void run('accept', async () => {
                    await respondToBooking({ bookingId: booking.id, accept: true });
                    logEvent('rental_confirmed', {
                      surface: 'other',
                      targetType: 'booking',
                      targetId: booking.id,
                    });
                  })
                }
              />
              <Button
                label="Decline"
                variant="outline"
                onPress={() =>
                  void run('decline', async () => {
                    await respondToBooking({ bookingId: booking.id, accept: false });
                    logEvent('rental_declined', {
                      surface: 'other',
                      targetType: 'booking',
                      targetId: booking.id,
                    });
                  })
                }
              />
            </>
          ) : null}

          {booking.status === 'confirmed' && isLender && !booking.handoff.dropoffAt ? (
            <Button
              label="I've dropped it off"
              loading={busy}
              onPress={() => setPhotoSheet('dropoff')}
            />
          ) : null}

          {booking.status === 'confirmed' && !isLender ? (
            <Button
              label="I have it"
              loading={busy}
              disabled={!booking.handoff.dropoffAt}
              onPress={() =>
                void run('confirm that', async () => {
                  await confirmReceipt({ bookingId: booking.id });
                  logEvent('rental_received', {
                    surface: 'other',
                    targetType: 'booking',
                    targetId: booking.id,
                  });
                })
              }
            />
          ) : null}

          {booking.status === 'with_renter' && !isLender ? (
            returnUnlocked ? (
              <Button label="I've returned it" onPress={() => setPhotoSheet('return')} />
            ) : (
              <View>
                <Button label="I've returned it" disabled onPress={() => undefined} />
                <Text variant="caption" tone="muted" uppercase={false} style={styles.lockNote}>
                  Return photos unlock on{' '}
                  {booking.endDate ? formatShortDate(returnUnlocksOn(booking.endDate)) : ''}, the
                  last day of your rental.
                </Text>
              </View>
            )
          ) : null}

          {booking.status === 'with_renter' && isLender ? (
            <Button
              // Either side can still start the return — a lender who
              // gets it handed back in person should not have to wait
              // for the renter to tap something.
              label="It's back"
              loading={busy}
              onPress={() =>
                void run('confirm the return', async () => {
                  const photo = await askPhoto();
                  await confirmReturn({
                    bookingId: booking.id,
                    ...(photo ? { photos: [photo] } : {}),
                  });
                  logEvent('rental_returned', {
                    surface: 'other',
                    targetType: 'booking',
                    targetId: booking.id,
                  });
                })
              }
            />
          ) : null}

          {booking.status === 'returned' && isLender ? (
            <>
              {/* The second half of the handshake. She has said she
                  returned it; this is him saying he has it and it is
                  fine, which ends the rental now rather than leaving
                  it open for two days waiting on a problem report
                  that is never coming. */}
              <Button
                label="Got it back, all good"
                loading={busy}
                onPress={() =>
                  void run('confirm the return', async () => {
                    const photo = await askPhoto();
                    await confirmReturn({
                      bookingId: booking.id,
                      ...(photo ? { photos: [photo] } : {}),
                    });
                    logEvent('rental_returned', {
                      surface: 'other',
                      targetType: 'booking',
                      targetId: booking.id,
                    });
                  })
                }
              />
              {/* The RETURN problem — damage, missing, not back. Named
                  for what it is, because the moderation report below
                  is also "report a problem", and two identical buttons
                  on one screen is worse than two long ones. */}
              <Button label="Report a return problem" variant="outline" onPress={onFlagProblem} />
            </>
          ) : null}

          {/* Reviews open once the dispute window has closed. Reviewing
              a rental that is about to be disputed helps nobody. */}
          {booking.status === 'completed' &&
          !(isLender ? booking.reviews.lenderReviewId : booking.reviews.renterReviewId) ? (
            <Button label={`Review @${them.username}`} onPress={() => setReviewing(true)} />
          ) : null}

          <Button label="Report a problem" variant="text" onPress={() => setReporting(true)} />

          {(booking.status === 'requested' || booking.status === 'confirmed') &&
          !(booking.status === 'requested' && isLender) ? (
            <Button label="Cancel rental" variant="text" onPress={onCancel} />
          ) : null}
        </View>
      </ScrollView>

      <ReviewSheet
        visible={reviewing}
        bookingId={booking.id}
        aboutUsername={them.username}
        onClose={() => setReviewing(false)}
      />

      <ReportSheet
        visible={reporting}
        targetType="booking"
        targetId={booking.id}
        targetUid={isLender ? booking.renterUid : booking.lenderUid}
        targetLabel={`this rental of ${booking.listing.name}`}
        onClose={() => setReporting(false)}
      />

      {profile ? (
        <HandoffPhotosSheet
          visible={photoSheet !== null}
          kind={photoSheet ?? 'dropoff'}
          uid={profile.uid}
          bookingId={booking.id}
          onClose={() => setPhotoSheet(null)}
          onSubmit={submitHandoffPhotos}
        />
      ) : null}
    </Screen>
  );
}

function StatusBanner({ booking, isLender }: { booking: Booking; isLender: boolean }) {
  const copy: Record<string, string> = {
    requested: isLender
      ? `She’s asked to rent this. Accept or decline within ${REQUEST_EXPIRY_HOURS} hours.`
      : `Waiting on an answer. She has ${REQUEST_EXPIRY_HOURS} hours.`,
    confirmed: booking.handoff.dropoffAt
      ? isLender
        ? 'Dropped off. Waiting for her to confirm she has it.'
        : 'It’s been dropped off. Confirm when you have it.'
      : isLender
        ? 'Confirmed. Record the drop-off with a photo when you hand it over.'
        : 'Confirmed. She’ll drop it off and you confirm when you have it.',
    with_renter: isLender ? 'She has it right now.' : 'You have it. Return it by the end date.',
    returned: isLender
      ? `She's returned it. Confirm you have it back, or report a problem within ${RETURN_DISPUTE_WINDOW_HOURS} hours.`
      : `Returned. She confirms, or it closes on its own in ${RETURN_DISPUTE_WINDOW_HOURS} hours.`,
    completed: 'All done.',
    declined: booking.declineReason ?? 'Declined.',
    cancelled: booking.cancellationReason ?? 'Cancelled.',
    disputed: 'A problem was reported. Loane is reviewing it.',
  };

  return (
    <Card style={styles.banner}>
      <Text variant="label">{BOOKING_STATUS_LABELS[booking.status]}</Text>
      <Text variant="bodySmall" tone="secondary" style={styles.blockBody}>
        {copy[booking.status]}
      </Text>
    </Card>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <Text variant={strong ? 'body' : 'bodySmall'} tone={strong ? 'primary' : 'secondary'}>
        {label}
      </Text>
      <Text variant={strong ? 'body' : 'bodySmall'} style={strong ? styles.strong : undefined}>
        {value}
      </Text>
    </View>
  );
}

/**
 * Every condition photo with what it shows, in the order they were
 * taken. Slot order is fixed (shared/src/handoff.ts): the garment, then
 * where it was left. Older rentals with one drop-off photo still label
 * sensibly.
 */
function photoRecord(booking: Booking): { photo: ImageRef; label: string }[] {
  const slot = ['garment', 'where it was left'];
  return [
    ...booking.handoff.dropoffPhotos.map((photo, i) => ({
      photo,
      label: `Drop-off · ${slot[i] ?? 'extra'}`,
    })),
    ...booking.handoff.returnPhotos.map((photo, i) => ({
      photo,
      label: i < slot.length ? `Return · ${slot[i]}` : 'Back with lender',
    })),
  ];
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md },
  banner: { backgroundColor: color.surface.muted },
  piece: { flexDirection: 'row', alignItems: 'center' },
  cover: { width: 56, height: 72, backgroundColor: color.surface.muted },
  pieceText: { flex: 1, marginLeft: spacing.md },
  person: { flexDirection: 'row', alignItems: 'center' },
  personText: { flex: 1, marginLeft: spacing.md },
  block: {},
  blockBody: { marginTop: spacing.xs },
  breakdown: { marginTop: spacing.sm, gap: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  strong: { fontWeight: '600' },
  photoRow: { marginTop: spacing.sm },
  photoCell: { width: 104, marginRight: spacing.sm },
  photo: {
    width: 104,
    height: 130,
    borderRadius: radius.sm,
    backgroundColor: color.surface.muted,
  },
  photoLabel: { marginTop: spacing.xs },
  lockNote: { marginTop: spacing.sm, textAlign: 'center' },
  problem: { borderColor: color.border.error },
  actions: { gap: spacing.sm, marginTop: spacing.sm, minHeight: controls.minTapTarget },
});
