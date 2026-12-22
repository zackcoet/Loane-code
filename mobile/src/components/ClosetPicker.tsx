/**
 * "Which piece is this?" — the sheet that opens after she taps a spot on
 * a photo.
 *
 * Two groups: her own active listings, then pieces she has rented and
 * actually had (see useRentedListings). Those are exactly what the
 * server accepts, so she never sees an option that would be refused.
 * See docs/post-tagging.md.
 */

import { Image, Modal, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { color, controls, formatCentsShort, spacing, type Listing } from '@loane/shared';
import { EmptyState } from './EmptyState';
import { Header } from './Header';
import { Text } from './Text';

interface Props {
  visible: boolean;
  listings: Listing[];
  /** Pieces she rented and had. Tagging one credits the owner's closet. */
  rented?: Listing[];
  /** Already tagged on this photo, so they are not offered twice. */
  takenIds: string[];
  onPick: (listing: Listing) => void;
  onClose: () => void;
}

export function ClosetPicker({ visible, listings, rented = [], takenIds, onPick, onClose }: Props) {
  const mine = listings.filter((l) => !takenIds.includes(l.id));
  const borrowed = rented.filter((l) => !takenIds.includes(l.id));
  const sections = [
    { title: 'My closet', data: mine },
    { title: "Pieces you've rented", data: borrowed },
  ].filter((section) => section.data.length > 0);
  const nothingAtAll = listings.length === 0 && rented.length === 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <Header title="Tag something" onBack={onClose} />

        {sections.length === 0 ? (
          <EmptyState
            title={nothingAtAll ? 'Nothing to tag yet' : 'All tagged'}
            body={
              nothingAtAll
                ? 'Add something to your closet, or rent a piece, and you can tag it in your looks.'
                : 'Everything you can tag is already on this photo.'
            }
          />
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(listing) => listing.id}
            contentContainerStyle={styles.list}
            stickySectionHeadersEnabled={false}
            renderSectionHeader={({ section }) => (
              <Text variant="label" tone="muted" style={styles.sectionLabel}>
                {section.title}
              </Text>
            )}
            renderItem={({ item, section }) => (
              <Pressable
                onPress={() => onPick(item)}
                accessibilityRole="button"
                accessibilityLabel={`Tag ${item.name}`}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                {item.coverUrl ? (
                  <Image source={{ uri: item.coverUrl }} style={styles.thumb} resizeMode="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]} />
                )}
                <View style={styles.rowText}>
                  <Text numberOfLines={1}>{item.name}</Text>
                  <Text variant="bodySmall" tone="secondary">
                    {item.pricing.threeDayCents != null
                      ? `${formatCentsShort(item.pricing.threeDayCents)} · 3 days`
                      : item.salePriceCents != null
                        ? `${formatCentsShort(item.salePriceCents)} to own`
                        : '-'}
                  </Text>
                  {section.title !== 'My closet' ? (
                    <Text variant="caption" tone="muted" uppercase={false} numberOfLines={1}>
                      Rented from @{item.owner.username}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: color.surface.page },
  list: { padding: spacing.md },
  sectionLabel: { paddingTop: spacing.md, paddingBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    minHeight: controls.minTapTarget,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.default,
  },
  rowPressed: { backgroundColor: color.surface.muted },
  thumb: {
    width: 56,
    height: 56,
    borderWidth: 1,
    borderColor: color.border.default,
    backgroundColor: color.surface.muted,
  },
  thumbEmpty: {},
  rowText: { flex: 1, marginLeft: spacing.md },
});
