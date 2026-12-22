/**
 * The two tabs on a profile: Closet and Posts.
 *
 * CLOSET IS FIRST AND OPEN BY DEFAULT, on purpose. Loane is a rental
 * app — the merchandise leads and the looks support it. A profile that
 * opened on Posts made her closet something you had to go and find.
 *
 * Three across, like Instagram, because a rail of thumbnails reads as a
 * collection where two big cards read as a list of two things. Closet
 * tiles carry the rent price, so the grid answers "what does this cost"
 * without a single tap.
 *
 * Saved and Liked used to live here as tabs. They are hers, not a
 * visitor's, and they are not merchandise — they moved to the side
 * panel. Reviews moved to the rating in the header, which is where
 * somebody deciding whether to trust her is already looking.
 */

import { useState } from 'react';
import { useRouter } from 'expo-router';
import { usePostDraft } from '../post/postDraft';
import { startLook } from '../post/startLook';
import { ProfileGateSheet } from './ProfileGateSheet';
import { useProfileGate } from '../hooks/useProfileGate';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { color, formatCentsShort, radius, spacing, type Listing, type Post } from '@loane/shared';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import { Text } from './Text';
import { useUserListings, useUserPosts } from '../hooks/useProfile';
import { useIsSaved } from '../hooks/useSaved';

/**
 * Profile tiles are 3:4, portrait, not square. Ella's call: a garment
 * is taller than it is wide, and a square grid cut off hems and heads.
 * Height is width x this.
 */
const TILE_TALL = 4 / 3;

const TABS = ['closet', 'posts'] as const;
const TAB_LABELS = { closet: 'Closet', posts: 'Posts' } as const;
type ProfileTab = (typeof TABS)[number];

const COLUMNS = 3;
/** The hairline between tiles. Instagram uses a gap this small. */
const GUTTER = 2;

interface Props {
  uid: string;
  /** Changes the empty-state wording between "you" and "she". */
  isMe: boolean;
}

export function ProfileTabs({ uid, isMe }: Props) {
  const router = useRouter();
  const draft = usePostDraft();
  const [tab, setTab] = useState<ProfileTab>('closet');
  // Posting a look needs a profile photo — see useProfileGate.
  const gate = useProfileGate();
  const { width } = useWindowDimensions();

  const posts = useUserPosts(uid);
  const listings = useUserListings(uid);

  const tileWidth = (width - GUTTER * (COLUMNS - 1)) / COLUMNS;
  // Pieces are cards, two across, so the name and price have room.
  const cardWidth = (width - spacing.md * 3) / 2;

  return (
    <View style={styles.wrapper}>
      <View style={styles.tabRow}>
        {TABS.map((value) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === value }}
            onPress={() => setTab(value)}
            style={[styles.tab, tab === value && styles.tabActive]}
          >
            <Text variant="label" tone={tab === value ? 'primary' : 'muted'}>
              {TAB_LABELS[value]}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'closet' ? (
        listings.loading ? (
          <Loading />
        ) : listings.items.length === 0 ? (
          <EmptyState
            title="Nothing in the closet yet"
            body={
              isMe
                ? 'Pieces you list to rent or sell will live here.'
                : 'She has not listed anything yet.'
            }
            actionLabel={isMe ? 'Add a piece' : undefined}
            onAction={isMe ? () => router.push('/add-to-closet') : undefined}
          />
        ) : (
          <View style={styles.closetGrid}>
            {listings.items.map((listing) => (
              <ClosetTile
                key={listing.id}
                listing={listing}
                size={cardWidth}
                onPress={() =>
                  router.push({ pathname: '/listing/[id]', params: { id: listing.id } })
                }
              />
            ))}
          </View>
        )
      ) : posts.loading ? (
        <Loading />
      ) : posts.items.length === 0 ? (
        <EmptyState
          title="No posts yet"
          body={isMe ? 'Looks you post will show up here.' : 'She has not posted a look yet.'}
          actionLabel={isMe ? 'Post a look' : undefined}
          onAction={
            isMe ? () => gate.run('postLook', () => void startLook(draft, router.push)) : undefined
          }
        />
      ) : (
        <View style={styles.grid}>
          {posts.items.map((post) => (
            <PostTile
              key={post.id}
              post={post}
              size={tileWidth}
              onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
            />
          ))}
        </View>
      )}

      <ProfileGateSheet gate={gate} />
    </View>
  );
}

/** A piece, with what it costs to rent for three days. */
function ClosetTile({
  listing,
  size,
  onPress,
}: {
  listing: Listing;
  size: number;
  onPress: () => void;
}) {
  /*
    A heart on every closet tile.

    Saving used to be reachable only from a listing's own page, so a
    student browsing somebody's closet had to open each piece to keep
    it — and anything she did not save never reached the fitting room,
    which is fed from Saved.
  */
  const { saved, toggle } = useIsSaved(listing.id);
  const rent = listing.pricing?.threeDayCents;
  const buy = listing.salePriceCents;
  const price = rent != null ? formatCentsShort(rent) : buy != null ? formatCentsShort(buy) : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        price
          ? `${listing.name}, ${price}${rent != null ? ' for three days' : ' to own'}`
          : listing.name
      }
      style={({ pressed }) => [styles.closetCard, { width: size }, pressed && styles.pressed]}
    >
      {listing.coverUrl ? (
        <Image source={{ uri: listing.coverUrl }} style={styles.closetPhoto} resizeMode="cover" />
      ) : (
        <View style={styles.closetPhoto} />
      )}
      <Text variant="bodySmall" tone="secondary" numberOfLines={1} style={styles.closetName}>
        {listing.name}
      </Text>
      {price ? (
        <Text variant="bodySmall" style={styles.closetPrice}>
          {price}
          {rent == null ? ' to buy' : ''}
        </Text>
      ) : null}
      <Pressable
        onPress={() => void toggle('closet')}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={saved ? `Remove ${listing.name} from saved` : `Save ${listing.name}`}
        style={styles.tileHeart}
      >
        <Icon name={saved ? 'heart' : 'heart-outline'} size={16} tint={color.border.accent} />
      </Pressable>
    </Pressable>
  );
}

/** A look, with how many pieces it tags. */
function PostTile({ post, size, onPress }: { post: Post; size: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={post.caption || `Look by @${post.author.username}`}
      style={({ pressed }) => [
        styles.tile,
        { width: size, height: size * TILE_TALL },
        pressed && styles.pressed,
      ]}
    >
      {post.photos[0] ? (
        <Image source={{ uri: post.photos[0].url }} style={styles.image} resizeMode="cover" />
      ) : null}
      {post.taggedListings.length > 0 ? (
        <View style={styles.tagged}>
          <Text variant="caption" tone="inverse" uppercase={false}>
            {post.taggedListings.length}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={color.icon.default} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, marginTop: spacing.lg },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.default,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  tabActive: { borderBottomWidth: 2, borderBottomColor: color.border.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GUTTER },
  tile: { backgroundColor: color.surface.muted },
  pressed: { opacity: 0.7 },
  tileHeart: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: color.surface.raised,
  },
  closetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, padding: spacing.md },
  closetCard: {
    borderRadius: radius.panel,
    overflow: 'hidden',
    paddingBottom: spacing.md,
    backgroundColor: color.surface.raised,
  },
  closetPhoto: {
    width: '100%',
    aspectRatio: 1 / TILE_TALL,
    backgroundColor: color.surface.muted,
  },
  closetName: { textAlign: 'center', marginTop: spacing.sm, paddingHorizontal: spacing.sm },
  closetPrice: { textAlign: 'center', fontWeight: '600' },
  image: { width: '100%', height: '100%' },
  tagged: {
    position: 'absolute',
    right: 4,
    top: 4,
    minWidth: 18,
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 9,
    backgroundColor: color.scrim.onPhoto,
  },
  loading: { paddingVertical: spacing.xl, alignItems: 'center' },
});
