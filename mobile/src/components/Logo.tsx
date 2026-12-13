/**
 * The Loane mark: Ella's two interlocking rings, lime and red, and the
 * script "loane" wordmark. EXPERIMENT, December 2026.
 *
 * BOTH ARE HIGH-RESOLUTION RENDERS OF ELLA'S OWN ARTWORK.
 *
 *   assets/logo-rings.png   868 x 876. The rings' exact centres, radii,
 *                           thickness and interlock were measured from
 *                           her 171px file and drawn as perfect circles,
 *                           so they are smooth at any size. Crisp to
 *                           about 290pt tall on a 3x iPhone.
 *   assets/loane-script.png 1380 x 598, tinted raspberry in the app.
 *                           Her script "loane" traced into
 *                           smooth curves from her 406px image and
 *                           re-rendered. Crisp to about 460pt wide.
 *
 * The old 171px rings were drawn at ~146pt on the welcome screen — 2.5x
 * past what they could hold — which is why it looked blurry.
 *
 * Two lockups:
 *
 *   mark   the rings alone: headers, the loader, the + sheet
 *   below  the rings with the script wordmark underneath
 *
 * `across` is kept as a name so older screens keep working, and
 * resolves to `below`. `raised` adds a soft shadow under each piece,
 * for the welcome screen where the logo is the whole page.
 */

import { Image, StyleSheet, View } from 'react-native';
import { color } from '@loane/shared';
import RINGS from '../../assets/logo-rings.png';
import SCRIPT from '../../assets/loane-script.png';

/** Each artwork's own proportions, width over height. */
const RINGS_ASPECT = 868 / 876;
const SCRIPT_ASPECT = 1380 / 598;

/**
 * How tall the rings are drawn, relative to `size`.
 *
 * `size` used to mean one circle's diameter, and every screen already
 * passes a number chosen for that. This keeps the mark taking up about
 * the same room it did, so no screen has to be re-tuned.
 */
const HEIGHT_PER_SIZE = 1.4;

/** The wordmark's width relative to the rings' width. */
const SCRIPT_PER_RINGS = 1.15;

/** Below this size the wordmark is dropped unless asked for. */
const WORDMARK_INSIDE_MIN = 64;

/** The mark's drawn size for a given `size`. Shared with LoaneLoader. */
export function markBox(size: number) {
  const height = Math.round(size * HEIGHT_PER_SIZE);
  return { width: Math.round(height * RINGS_ASPECT), height };
}

type Lockup = 'auto' | 'mark' | 'below' | 'across';

interface Props {
  /** Roughly one ring's diameter, in points. */
  size?: number;
  lockup?: Lockup;
  /** A soft shadow under the artwork, for depth. Welcome screen only. */
  raised?: boolean;
  /**
   * Space between the rings and the wordmark. The welcome screen sets
   * it to match the gap under the wordmark, so the stack reads evenly.
   */
  gap?: number;
}

/** The rings alone, as an image. Exported for LoaneLoader. */
export function Mark({ size, raised = false }: { size: number; raised?: boolean }) {
  return (
    // iOS draws a shadow from the image's own shape when the wrapper has
    // no background, so the rings cast ring-shaped shadows, not a box.
    <View style={raised && styles.ringsShadow}>
      <Image
        source={RINGS}
        style={[markBox(size), { tintColor: color.logo.ringsTint }]}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="Loane"
      />
    </View>
  );
}

/**
 * The script "loane" on its own, no rings. For places where the word
 * carries the brand by itself, like the top of the side menu.
 */
export function Wordmark({ width }: { width: number }) {
  return (
    <Image
      source={SCRIPT}
      style={{ width, height: Math.round(width / SCRIPT_ASPECT), tintColor: color.logo.right }}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Loane"
    />
  );
}

export function Logo({ size = 96, lockup = 'auto', raised = false, gap = 4 }: Props) {
  const resolved: Lockup =
    lockup === 'auto' ? (size >= WORDMARK_INSIDE_MIN ? 'below' : 'mark') : lockup;

  if (resolved === 'mark') return <Mark size={size} raised={raised} />;

  const width = Math.round(markBox(size).width * SCRIPT_PER_RINGS);
  return (
    <View style={styles.stack}>
      <Mark size={size} raised={raised} />
      <View style={[{ marginTop: gap }, raised && styles.scriptShadow]}>
        <Image
          source={SCRIPT}
          // Raspberry, the right ring's colour, so word and mark match.
          // The artwork is one colour, so a tint recolours it exactly.
          style={{ width, height: Math.round(width / SCRIPT_ASPECT), tintColor: color.logo.right }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { alignItems: 'center' },
  ringsShadow: {
    shadowColor: color.shadow.logo,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  // Lighter and closer than the rings, so the word reads as pressed
  // into the page rather than floating above it.
  scriptShadow: {
    shadowColor: color.shadow.logo,
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
});
