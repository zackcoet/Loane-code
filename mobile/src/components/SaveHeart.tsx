/**
 * A heart that adds a piece to Closet Crushes, for sitting INSIDE a
 * banner on a look's photo.
 *
 * Ella's ask: saving a piece you spot in a look used to mean opening the
 * owner's profile, finding the piece and hearting it there. Now the
 * heart is on the banner that names the piece.
 *
 * It is its own Pressable inside the banner's Pressable, so tapping the
 * heart saves and tapping anywhere else on the banner still opens the
 * piece. The glyph is small to fit the banner; hitSlop brings the tap
 * area up to the 44pt minimum.
 *
 * Saving goes through useIsSaved, which calls the saveListing Cloud
 * Function. Never a direct write: saves drive a counter on the listing.
 */

import { Pressable, StyleSheet } from 'react-native';
import { color, controls } from '@loane/shared';
import { Icon } from './Icon';
import { useIsSaved } from '../hooks/useSaved';

const GLYPH = 18;
/** Extra reach on every side, so the target is 44pt though the glyph is 18. */
const SLOP = (controls.minTapTarget - GLYPH) / 2;

interface Props {
  listingId: string;
  /** Says what she is saving, for a screen reader. */
  name: string;
}

export function SaveHeart({ listingId, name }: Props) {
  const { saved, toggle } = useIsSaved(listingId);

  return (
    <Pressable
      onPress={() => void toggle('feed')}
      hitSlop={SLOP}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={
        saved ? `Remove ${name} from Closet Crushes` : `Add ${name} to Closet Crushes`
      }
      style={({ pressed }) => [styles.heart, pressed && styles.pressed]}
    >
      <Icon name={saved ? 'heart' : 'heart-outline'} size={GLYPH} tint={color.border.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heart: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
