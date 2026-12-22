/**
 * The Loane mark, breathing. Our loading indicator.
 *
 * ONE component for every full-screen wait — launch, sign-up, uploading
 * a post or a listing, and payment once that lands. A spinning platform
 * `ActivityIndicator` says "an app is thinking". This says "Loane is
 * thinking", and a wait is one of the few moments somebody is
 * definitely looking at the screen.
 *
 * The mark is Ella's artwork as a single image now, so it cannot be
 * taken apart and assembled the way the old drawn circles were. Instead
 * it fades in while growing slightly, holds, and fades out. Unhurried on
 * purpose: a fast loop reads as anxious.
 *
 * It uses <Mark> from Logo.tsx rather than its own copy of the image. A
 * loader with its own idea of the logo is a second logo nobody is
 * maintaining.
 *
 * Honours Reduce Motion. Someone who has asked their phone to stop
 * animating things has asked for a reason, and they get the mark, held
 * still.
 */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { color, spacing } from '@loane/shared';
import { Mark } from './Logo';
import { Text } from './Text';

/** One full cycle: fade in and grow, hold, fade out. */
const CYCLE_MS = 2200;

/** How small the mark starts, as a fraction of its full size. */
const START_SCALE = 0.86;

/**
 * The cycle, as fractions of CYCLE_MS. Both ends fade, so the jump back
 * to 0 when the loop restarts is invisible.
 */
const PHASE = {
  arrived: 0.45,
  leave: 0.8,
};

interface Props {
  /** Roughly one ring's diameter, in points. */
  size?: number;
  /** A line under the mark. Say what is happening, not "Loading". */
  label?: string;
  /** Fills its parent and centres itself. For a whole screen. */
  fullScreen?: boolean;
}

export function LoaneLoader({ size = 44, label, fullScreen = false }: Props) {
  const progress = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;

    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: CYCLE_MS, easing: Easing.inOut(Easing.quad) }),
      -1,
      false,
    );

    // Without this the animation keeps running against an unmounted
    // view, which reanimated warns about.
    return () => cancelAnimation(progress);
  }, [reduceMotion, progress]);

  const breathe = useAnimatedStyle(() => {
    if (reduceMotion) return { opacity: 1, transform: [{ scale: 1 }] };
    return {
      opacity: interpolate(progress.value, [0, PHASE.arrived, PHASE.leave, 1], [0, 1, 1, 0]),
      transform: [
        {
          scale: interpolate(progress.value, [0, PHASE.arrived], [START_SCALE, 1], 'clamp'),
        },
      ],
    };
  });

  return (
    <View
      style={[styles.wrap, fullScreen && styles.fullScreen]}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
    >
      <Animated.View style={breathe}>
        <Mark size={size} />
      </Animated.View>
      {label ? (
        <Text variant="bodySmall" tone="secondary" style={styles.label}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  fullScreen: { flex: 1, backgroundColor: color.surface.page },
  label: { marginTop: spacing.md, textAlign: 'center' },
});
