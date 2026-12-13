/**
 * Find Friends — the one place to find people to follow.
 *
 * Search by name, first or last name, or @username, with typos forgiven
 * (shared/src/peopleSearch.ts). Before she types: a door to match her
 * contacts, suggested closets on her campus (ranked by mutual follows,
 * server side), then the closets she is already connected to. Every row
 * has its own Follow button so she can follow three people without
 * leaving the screen, which is what the setup checklist asks of her.
 *
 * Contacts matching itself lives on /contacts, because that screen has
 * to explain what leaves her phone BEFORE iOS asks for permission.
 *
 * "Find Friends" because it is what Instagram, TikTok and Snapchat call
 * this, and friends is warmer than people. It used to be two menu rows,
 * Find Friends and Find People, and nobody could tell them apart.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SectionList,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  fonts,
  color,
  controls,
  radius,
  searchPeople,
  spacing,
  type,
  type UserSummary,
} from '@loane/shared';
import { Avatar } from '../src/components/Avatar';
import { Button } from '../src/components/Button';
import { EmptyState } from '../src/components/EmptyState';
import { Header } from '../src/components/Header';
import { Icon } from '../src/components/Icon';
import { Screen } from '../src/components/Screen';
import { Text } from '../src/components/Text';
import { useAuth } from '../src/auth/AuthProvider';
import { followUser, unfollowUser } from '../src/firebase/callables';
import { callableErrorMessage } from '../src/firebase/errors';
import {
  useFollowingUids,
  useStudentSearch,
  useSuggestedRecipients,
} from '../src/hooks/useFollowing';
import { useSuggestedClosets } from '../src/hooks/useSuggestedClosets';
import { useHiddenUids } from '../src/hooks/useBlocks';
import { useProfileChecklist } from '../src/hooks/useProfileChecklist';

/** A row on this screen: a student, plus an optional line under her name. */
interface PersonItem extends UserSummary {
  note?: string;
}

interface Section {
  title?: string;
  data: PersonItem[];
}

export default function FindFriends() {
  const router = useRouter();
  const { profile } = useAuth();
  const [term, setTerm] = useState('');
  const { results, searching } = useStudentSearch(term);
  const { people: known, loading: loadingKnown } = useSuggestedRecipients();
  const { closets: suggested, loading: loadingSuggested } = useSuggestedClosets(20);
  const hidden = useHiddenUids();
  const follow = useFollowState();

  // "Find your friends" on her profile checklist is the one item with
  // nothing to measure — there is no field that means "she looked".
  // Opening this screen is the whole ask, so opening it is what ticks
  // it. Written once; the hook ignores every visit after the first.
  const { markFoundFriends } = useProfileChecklist();
  useEffect(() => {
    void markFoundFriends();
  }, [markFoundFriends]);

  const typing = term.trim().length >= 2;

  const sections = useMemo<Section[]>(() => {
    const visible = (p: UserSummary) => !hidden.has(p.uid) && p.uid !== profile?.uid;

    if (typing) {
      // Her own people first — a name she half-remembers is usually
      // somebody she already knows — then everyone else on campus.
      const mine = searchPeople(term, known);
      const seen = new Set(mine.map((p) => p.uid));
      const data = [...mine, ...results.filter((r) => !seen.has(r.uid))].filter(visible);
      return data.length > 0 ? [{ data }] : [];
    }

    const out: Section[] = [];
    const ideas: PersonItem[] = suggested.filter(visible).map((c) => ({
      ...c,
      note:
        c.mutualCount > 0
          ? `${c.mutualCount} mutual${c.mutualCount === 1 ? '' : 's'}`
          : `@${c.username}`,
    }));
    if (ideas.length > 0) out.push({ title: 'Suggested on your campus', data: ideas });

    // Not again if she already saw them in the suggestions above.
    const shown = new Set(ideas.map((p) => p.uid));
    const mine = known.filter((p) => visible(p) && !shown.has(p.uid));
    if (mine.length > 0) out.push({ title: 'Closets you know', data: mine });
    return out;
  }, [known, results, suggested, term, typing, hidden, profile]);

  const loading = !typing && (loadingKnown || loadingSuggested);

  return (
    <Screen flush>
      <Header title="Find Friends" onBack={() => router.back()} />

      <View style={styles.searchRow}>
        <Icon name="search" size={18} tint={color.icon.muted} />
        <TextInput
          value={term}
          onChangeText={setTerm}
          placeholder="Search by name or @username"
          placeholderTextColor={color.text.muted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.search}
        />
        {term ? (
          <Pressable
            onPress={() => setTerm('')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Icon name="close-circle" size={18} tint={color.icon.muted} />
          </Pressable>
        ) : null}
      </View>

      {typing ? null : (
        <Pressable
          onPress={() => router.push('/contacts')}
          accessibilityRole="button"
          accessibilityLabel="Find friends from your contacts"
          style={({ pressed }) => [styles.contactsRow, pressed && styles.pressed]}
        >
          <View style={styles.contactsIcon}>
            <Icon name="people-outline" size={20} tint={color.icon.default} />
          </View>
          <View style={styles.personText}>
            <Text variant="bodySmall" style={styles.strong}>
              Find friends from your contacts
            </Text>
            <Text variant="caption" tone="muted" uppercase={false}>
              See who's already on Loane. We never save your contacts.
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} tint={color.icon.muted} />
        </Pressable>
      )}

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={color.icon.default} />
        </View>
      ) : sections.length === 0 ? (
        <EmptyState
          title={typing ? 'Nobody by that name' : 'Nobody here yet'}
          body={
            typing
              ? searching
                ? 'Still looking…'
                : 'Check the spelling, or try her first or last name.'
              : 'Search for someone, or invite your friends and they will show up here.'
          }
          actionLabel={typing ? undefined : 'Invite friends'}
          onAction={typing ? undefined : () => router.push('/invite-friends')}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(p) => p.uid}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <Text variant="label" tone="muted" style={styles.sectionLabel}>
                {section.title}
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
            <PersonRow
              person={item}
              following={follow.isFollowing(item.uid)}
              onToggleFollow={() => void follow.toggle(item.uid)}
              onPress={() => router.push(`/u/${item.username}`)}
            />
          )}
        />
      )}
    </Screen>
  );
}

/**
 * Who she follows, live from Firestore, with her taps applied on top.
 *
 * The follow row is written by a Cloud Function, so the snapshot lags
 * a tap by a round trip. Showing "Following" the instant she taps, and
 * dropping the override once the server agrees (or the call fails),
 * keeps the button from flickering back.
 */
function useFollowState() {
  const { uids } = useFollowingUids();
  const [pending, setPending] = useState<Map<string, boolean>>(new Map());

  const isFollowing = useCallback(
    (uid: string) => pending.get(uid) ?? uids.has(uid),
    [pending, uids],
  );

  const settle = useCallback((uid: string) => {
    setPending((current) => {
      const next = new Map(current);
      next.delete(uid);
      return next;
    });
  }, []);

  const toggle = useCallback(
    async (uid: string) => {
      const want = !isFollowing(uid);
      setPending((current) => new Map(current).set(uid, want));
      try {
        await (want ? followUser({ uid }) : unfollowUser({ uid }));
      } catch (error) {
        Alert.alert(
          callableErrorMessage(error, want ? 'Could not follow right now.' : 'Could not unfollow.'),
        );
      } finally {
        settle(uid);
      }
    },
    [isFollowing, settle],
  );

  return { isFollowing, toggle };
}

function PersonRow({
  person,
  following,
  onToggleFollow,
  onPress,
}: {
  person: PersonItem;
  following: boolean;
  onToggleFollow: () => void;
  onPress: () => void;
}) {
  return (
    <View style={styles.person}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open @${person.username}'s closet`}
        style={({ pressed }) => [styles.identity, pressed && styles.pressed]}
      >
        <Avatar url={person.photoUrl} name={person.displayName} size={44} />
        <View style={styles.personText}>
          <Text variant="bodySmall" style={styles.strong} numberOfLines={1}>
            {person.displayName}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1} uppercase={false}>
            {person.note ?? `@${person.username}`}
          </Text>
        </View>
      </Pressable>
      {/* Dark when it is an invitation, outline once it is done. */}
      <Button
        label={following ? 'Following' : 'Follow'}
        variant={following ? 'outline' : 'dark'}
        onPress={onToggleFollow}
        style={styles.followButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    height: controls.minTapTarget,
    borderRadius: radius.pill,
    backgroundColor: color.surface.muted,
  },
  search: {
    fontFamily: fonts.body,
    flex: 1,
    fontSize: type.bodySmall.size,
    color: color.text.primary,
  },
  contactsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: controls.minTapTarget,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.default,
  },
  contactsIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface.muted,
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },
  sectionLabel: { paddingTop: spacing.md, paddingBottom: spacing.sm },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  followButton: { height: controls.minTapTarget, paddingHorizontal: spacing.md, minWidth: 112 },
  pressed: { opacity: 0.6 },
  personText: { flex: 1 },
  strong: { fontWeight: '600' },
});
