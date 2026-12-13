/**
 * The two photos at a drop-off or a return: the garment, then where it
 * was left. Same screen for the lender dropping off and the renter
 * returning, so both sides of a rental leave the same kind of record.
 *
 * Both slots have to be filled before the button wakes up. The server
 * checks the count again (recordDropoff / confirmReturn); this screen is
 * only where it is made easy.
 *
 * Photos upload when she taps the button, not when she picks them, so
 * swapping a blurry shot costs nothing and a cancelled sheet leaves
 * nothing behind in Storage.
 */
import { useEffect, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { HANDOFF_PHOTO_SLOTS, color, controls, spacing, type ImageRef } from '@loane/shared';
import { Button } from './Button';
import { Header } from './Header';
import { Icon } from './Icon';
import { Screen } from './Screen';
import { Text } from './Text';
import { pickPhoto, uploadBookingPhoto, type PickedPhoto } from '../lib/photo';

interface Props {
  visible: boolean;
  kind: 'dropoff' | 'return';
  uid: string;
  bookingId: string;
  onClose: () => void;
  /** Called with the uploaded photos, in slot order. Throw to keep the sheet open. */
  onSubmit: (photos: ImageRef[]) => Promise<void>;
}

const COPY = {
  dropoff: {
    title: 'Drop-off photos',
    intro:
      'Two quick photos protect you both: the garment as you are handing it over, and where you left it.',
    button: "I've dropped it off",
  },
  return: {
    title: 'Return photos',
    intro:
      'Two quick photos protect you both: the garment as you are giving it back, and where you left it.',
    button: "I've returned it",
  },
} as const;

function chooseSource(): Promise<'camera' | 'library' | null> {
  return new Promise((resolve) => {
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
}

export function HandoffPhotosSheet({ visible, kind, uid, bookingId, onClose, onSubmit }: Props) {
  const [picked, setPicked] = useState<(PickedPhoto | null)[]>(HANDOFF_PHOTO_SLOTS.map(() => null));
  const [sending, setSending] = useState(false);
  const copy = COPY[kind];

  // A fresh sheet every time it opens.
  useEffect(() => {
    if (visible) setPicked(HANDOFF_PHOTO_SLOTS.map(() => null));
  }, [visible]);

  const fill = async (slot: number) => {
    const source = await chooseSource();
    if (!source) return;
    const photo = await pickPhoto(source, 'free');
    if (!photo) return;
    setPicked((current) => current.map((p, i) => (i === slot ? photo : p)));
  };

  const ready = picked.every(Boolean);

  const submit = async () => {
    if (!ready) return;
    setSending(true);
    try {
      const uploaded: ImageRef[] = [];
      const stamp = Date.now();
      for (const [index, photo] of picked.entries()) {
        uploaded.push(await uploadBookingPhoto(uid, bookingId, photo!, stamp + index));
      }
      await onSubmit(uploaded);
    } catch {
      // onSubmit reports its own error; the sheet stays open to retry.
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <Screen flush>
        <Header title={copy.title} onBack={sending ? undefined : onClose} />
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="bodySmall" tone="secondary">
            {copy.intro}
          </Text>

          {HANDOFF_PHOTO_SLOTS.map((slot, index) => {
            const photo = picked[index];
            return (
              <View key={slot.title} style={styles.slot}>
                <Text variant="label" tone="muted">
                  {index + 1} · {slot.title}
                </Text>
                <Text variant="bodySmall" tone="secondary" style={styles.hint}>
                  {slot.hint}
                </Text>
                <Pressable
                  onPress={() => void fill(index)}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel={
                    photo ? `Change photo: ${slot.title}` : `Add photo: ${slot.title}`
                  }
                  style={({ pressed }) => [styles.frame, pressed && styles.pressed]}
                >
                  {photo ? (
                    <>
                      <Image source={{ uri: photo.uri }} style={styles.image} resizeMode="cover" />
                      <View style={styles.change}>
                        <Text variant="caption" tone="inverse">
                          Change
                        </Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.empty}>
                      <Icon name="camera-outline" size={28} tint={color.icon.muted} />
                      <Text variant="caption" tone="muted">
                        Add photo
                      </Text>
                    </View>
                  )}
                </Pressable>
              </View>
            );
          })}

          <Button
            label={copy.button}
            onPress={() => void submit()}
            loading={sending}
            disabled={!ready}
            style={styles.button}
          />
          {!ready ? (
            <Text variant="caption" tone="muted" uppercase={false} style={styles.footnote}>
              Add both photos to continue.
            </Text>
          ) : null}
        </ScrollView>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  slot: { marginTop: spacing.lg },
  hint: { marginTop: spacing.xs, marginBottom: spacing.sm },
  frame: {
    height: 220,
    minHeight: controls.minTapTarget,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border.strong,
    backgroundColor: color.surface.section,
    overflow: 'hidden',
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  image: { width: '100%', height: '100%' },
  change: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: color.scrim.onPhoto,
  },
  pressed: { opacity: 0.7 },
  button: { marginTop: spacing.xl },
  footnote: { marginTop: spacing.sm, textAlign: 'center' },
});
