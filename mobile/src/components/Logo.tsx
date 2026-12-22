/**
 * The Loane mark: Ella's two interlocking rings, and the name in plain
 * bold type. EXPERIMENT, December 2026.
 *
 *   assets/logo-rings.png            868 x 876, chartreuse and raspberry
 *   assets/logo-rings-amaranth.png   the same artwork in gold and wine
 *
 * Both are high-resolution renders of Ella's own artwork, crisp to about
 * 290pt tall on a 3x iPhone.
 *
 * The old 171px rings were drawn at ~146pt on the welcome screen — 2.5x
 * past what they could hold — which is why it looked blurry.
 *
 * Two lockups:
 *
 *   mark   the rings alone: headers, the loader, the + sheet
 *   below  the rings with the name underneath
 *
 * `across` is kept as a name so older screens keep working, and
 * resolves to `below`. `raised` adds a soft shadow under each piece,
 * for the welcome screen where the logo is the whole page.
 */

import { Image, StyleSheet, Text, View } from 'react-native';
import { THEME, color, fontSize, fonts } from '@loane/shared';
import RINGS_ORIGINAL from '../../assets/logo-rings.png';
import RINGS_AMARANTH from '../../assets/logo-rings-amaranth.png';

/** Two-colour artwork cannot be tinted, so each colour theme has its own file. */
const RINGS = THEME === 'amaranth' ? RINGS_AMARANTH : RINGS_ORIGINAL;

/** The artwork's own proportions, width over height. */
const RINGS_ASPECT = 868 / 876;

/**
 * How tall the rings are drawn, relative to `size`.
 *
 * `size` used to mean one circle's diameter, and every screen already
 * passes a number chosen for that. This keeps the mark taking up about
 * the same room it did, so no screen has to be re-tuned.
 */
const HEIGHT_PER_SIZE = 1.4;

/** The word's type size relative to `size`. */
const WORD_PER_SIZE = 0.62;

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
 * The name in plain bold lowercase, for places where the word carries the
 * brand by itself, like the top of the side menu. This replaced the
 * script artwork; Ella asked for the cursive to go (2026-12-21).
 */
export function Wordmark({ size = fontSize['3xl'] }: { size?: number }) {
  return (
    <Text
      style={[
        styles.word,
        { fontFamily: fonts.heading, fontSize: size, lineHeight: Math.round(size * 1.25) },
      ]}
    >
      loane
    </Text>
  );
}

export function Logo({ size = 96, lockup = 'auto', raised = false, gap = 4 }: Props) {
  const resolved: Lockup =
    lockup === 'auto' ? (size >= WORDMARK_INSIDE_MIN ? 'below' : 'mark') : lockup;

  if (resolved === 'mark') return <Mark size={size} raised={raised} />;

  return (
    <View style={styles.stack}>
      <Mark size={size} raised={raised} />
      <View style={{ marginTop: gap }}>
        <Wordmark size={Math.round(size * WORD_PER_SIZE)} />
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
  word: { letterSpacing: -0.5, color: color.logo.right },
});
