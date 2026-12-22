/**
 * A small single-line rounded filter chip, e.g. the occasion row on
 * Discover.
 *
 * Height is fixed from the shared tokens. Its container must not let it
 * stretch — a horizontal ScrollView inside a flex column will pull children
 * to full height unless the ScrollView has `flexGrow: 0`, which is what
 * turned these into tall pills before.
 */

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, color, controls, radius, spacing, type } from '@loane/shared';

interface Props {
  label: string;
  active?: boolean;
  onPress: () => void;
  /**
   * A colour dot before the label, for garment colours. One colour, or
   * two for a print, which shows as halves. Values come from
   * `color.swatch`.
   */
  swatch?: readonly string[];
}

export function Chip({ label, active = false, onPress, swatch }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, swatch && styles.withSwatch, active && styles.chipActive]}
    >
      {swatch ? (
        <View style={styles.swatch}>
          {swatch.map((fill, i) => (
            <View key={i} style={[styles.swatchPart, { backgroundColor: fill }]} />
          ))}
        </View>
      ) : null}
      <Text style={[styles.text, active && styles.textActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const SWATCH = 14;

const styles = StyleSheet.create({
  chip: {
    height: controls.chipHeight,
    // Never let a flex parent stretch the chip vertically.
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.border.strong,
    borderRadius: radius.pill,
    backgroundColor: color.surface.raised,
    paddingHorizontal: spacing.md,
  },
  withSwatch: { flexDirection: 'row', gap: spacing.xs, paddingLeft: spacing.sm },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.swatchRing,
  },
  swatchPart: { flex: 1 },
  chipActive: {
    backgroundColor: color.accent.background,
    borderColor: color.accent.background,
  },
  text: { fontFamily: fonts.body, fontSize: type.bodySmall.size, color: color.text.primary },
  textActive: { color: color.accent.label },
});
