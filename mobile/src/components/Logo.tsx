/**
 * The Loane mark: Ella's two interlocking rings, lime and red.
 * EXPERIMENT, December 2026.
 *
 * THE EXACT ARTWORK, NOT A REDRAWING. assets/logo-rings.png is Ella's
 * file with the white background taken out (each pixel un-mixed from
 * white back to the pure lime or red, so the edges stay smooth on any
 * background) and cropped tight. A redrawn version was tried first and
 * Ella's note was to use the real one.
 *
 * The source is 171 x 175px, so it is crisp up to about 58pt tall on a
 * 3x iPhone. The welcome screen draws it bigger than that; a larger
 * export of the artwork would fix the softness there.
 *
 * Two lockups:
 *
 *   mark   the rings alone: headers, the loader, the + sheet
 *   below  the rings with LOANE letter-spaced underneath
 *
 * `across` is kept as a name so older screens keep working, and
 * resolves to `below`.
 */

import { Image, StyleSheet, Text, View } from 'react-native';
import { color, fonts } from '@loane/shared';
import SOURCE from '../../assets/logo-rings.png';

/** The artwork's own proportions, width over height. */
const ASPECT = 171 / 175;

/**
 * How tall the artwork is drawn, relative to `size`.
 *
 * `size` used to mean one circle's diameter, and every screen already
 * passes a number chosen for that. This keeps the mark taking up about
 * the same room it did, so no screen has to be re-tuned.
 */
const HEIGHT_PER_SIZE = 1.4;

/** Below this size the wordmark is dropped unless asked for. */
const WORDMARK_INSIDE_MIN = 64;

const LETTER_WEIGHT = '700' as const;

/** The mark's drawn size for a given `size`. Shared with LoaneLoader. */
export function markBox(size: number) {
  const height = Math.round(size * HEIGHT_PER_SIZE);
  return { width: Math.round(height * ASPECT), height };
}

type Lockup = 'auto' | 'mark' | 'below' | 'across';

interface Props {
  /** Roughly one ring's diameter, in points. */
  size?: number;
  lockup?: Lockup;
  /** The wordmark's colour. The rings themselves are never tinted. */
  wordmarkTint?: string;
}

/** The rings alone, as an image. Exported for LoaneLoader. */
export function Mark({ size }: { size: number }) {
  return (
    <Image
      source={SOURCE}
      style={markBox(size)}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Loane"
    />
  );
}

export function Logo({ size = 96, lockup = 'auto', wordmarkTint = color.logo.wordmark }: Props) {
  const resolved: Lockup =
    lockup === 'auto' ? (size >= WORDMARK_INSIDE_MIN ? 'below' : 'mark') : lockup;

  if (resolved === 'mark') return <Mark size={size} />;

  return (
    <View style={styles.stack}>
      <Mark size={size} />
      <Text
        style={[
          styles.wordmark,
          // Size only; styles.wordmark carries the family. The wordmark
          // scales with the mark, so this cannot be a constant.
          // eslint-disable-next-line no-restricted-syntax
          { fontSize: Math.max(11, size * 0.34), color: wordmarkTint },
        ]}
      >
        LOANE
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { alignItems: 'center' },
  wordmark: {
    fontFamily: fonts.heading,
    marginTop: 6,
    letterSpacing: 3,
    fontWeight: LETTER_WEIGHT,
  },
});
