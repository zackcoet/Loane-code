/**
 * The photo editor: crop, zoom and move, rotate, flip.
 *
 * Opened from an item's photos and from a look's Arrange step, through
 * usePhotoEditor() in src/lib/photoEditor.ts, which hands the photo in
 * and gets the result back. Nothing is changed until she taps Done;
 * Cancel and the back chevron leave the photo exactly as it was.
 *
 * HOW THE MATHS WORKS, because the rest of the file depends on it.
 *
 *   The stage is the grey area. The photo is drawn "contained" in it
 *   (whole photo visible) at size dispW x dispH, centred. On top of that
 *   she can zoom (s, never below 1) and move (tx, ty) it.
 *
 *   The crop box (cx, cy, cw, ch) is in the same stage points. Its
 *   corners drag, and are always kept INSIDE the photo as currently
 *   drawn, so the crop never reaches past the picture into the grey.
 *
 *   On Done the box is turned into fractions of the photo (0-1) and
 *   cropped with cropPhoto(), which already speaks fractions.
 *
 * Rotate and flip are applied to the file straight away rather than
 * drawn: the crop maths then only ever deals with an upright photo.
 *
 * Built on expo-image-manipulator, which the app already ships and which
 * runs in Expo Go. Brightness and filters would need native code that
 * Expo Go cannot load, so they are not here.
 */

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { color, controls, spacing } from '@loane/shared';
import { Button } from '../src/components/Button';
import { Chip } from '../src/components/Chip';
import { Header } from '../src/components/Header';
import { Icon, type IconName } from '../src/components/Icon';
import { LoaneLoader } from '../src/components/LoaneLoader';
import { Screen } from '../src/components/Screen';
import { Text } from '../src/components/Text';
import {
  cropPhoto,
  flipPhoto,
  rotatePhoto,
  uprightPhoto,
  type PickedPhoto,
} from '../src/lib/photo';
import { finishPhotoEdit, photoBeingEdited } from '../src/lib/photoEditor';

type Shape = 'original' | 'square' | '4:5' | '3:4';

const SHAPES: { value: Shape; label: string; ratio: number | null }[] = [
  // Original starts as the whole photo, and its corners drag freely.
  { value: 'original', label: 'Original', ratio: null },
  { value: 'square', label: 'Square', ratio: 1 },
  // The feed's own shape: a look is drawn at 4:5.
  { value: '4:5', label: '4:5', ratio: 4 / 5 },
  { value: '3:4', label: '3:4', ratio: 3 / 4 },
];

/** The smallest the crop box can be dragged, in points. */
const MIN_CROP = 60;
/** How far she can zoom in. */
const MAX_ZOOM = 5;
/** The visible corner mark; its tap area is the full 44pt. */
const CORNER = 18;
const CORNER_LINE = 3;
const SETTLE = { duration: 160 };

/** Treat a crop this close to the whole photo as "no crop". */
const WHOLE = 0.002;

type Corner = 'tl' | 'tr' | 'bl' | 'br';
const CORNERS: Corner[] = ['tl', 'tr', 'bl', 'br'];

export default function EditPhoto() {
  const router = useRouter();
  // Read once: the photo is handed over before this screen opens.
  const [original] = useState<PickedPhoto | null>(() => photoBeingEdited());
  /**
   * The photo as the editor works on it: re-read upright, with its REAL
   * size. The picker's own width and height can disagree with the
   * picture once a portrait shot is turned the right way up, and a crop
   * worked out from the wrong size lands outside the picture and fails.
   * That was "Could not save that edit". Reading it through the same
   * tool that does the crop means the two always agree.
   */
  const [base, setBase] = useState<PickedPhoto | null>(null);
  const [working, setWorking] = useState<PickedPhoto | null>(null);
  const [shape, setShape] = useState<Shape>('original');
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [busy, setBusy] = useState(false);

  // Opened with nothing to edit (a stale link, a hot reload): leave.
  useEffect(() => {
    if (!original) {
      router.back();
      return;
    }
    let live = true;
    uprightPhoto(original)
      .then((upright) => {
        if (!live) return;
        setBase(upright);
        setWorking(upright);
      })
      .catch((error) => {
        console.warn('[Loane] photo editor could not open the photo', error);
        if (!live) return;
        // Edit the photo as picked rather than not at all.
        setBase(original);
        setWorking(original);
      });
    return () => {
      live = false;
    };
  }, [original, router]);

  // The photo, contained in the stage, before any zoom.
  const fit =
    working && stage.w > 0 ? Math.min(stage.w / working.width, stage.h / working.height) : 0;
  const dispW = working ? working.width * fit : 0;
  const dispH = working ? working.height * fit : 0;
  const W = stage.w;
  const H = stage.h;
  const ratio = SHAPES.find((s) => s.value === shape)?.ratio ?? null;

  // Zoom and move.
  const s = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  // The crop box, in stage points.
  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);
  // Where a gesture started.
  const start = useSharedValue({ s: 1, tx: 0, ty: 0, cx: 0, cy: 0, cw: 0, ch: 0 });

  /** Back to no zoom, with the biggest box of the chosen shape, centred. */
  const resetFrame = useCallback(() => {
    if (dispW <= 0 || dispH <= 0) return;
    s.value = 1;
    tx.value = 0;
    ty.value = 0;
    let w = dispW;
    let h = dispH;
    if (ratio !== null) {
      if (w / h > ratio) w = h * ratio;
      else h = w / ratio;
    }
    cw.value = w;
    ch.value = h;
    cx.value = (W - w) / 2;
    cy.value = (H - h) / 2;
  }, [dispW, dispH, ratio, W, H, s, tx, ty, cx, cy, cw, ch]);

  // A new shape, a rotated or flipped photo, or the first measurement.
  useEffect(() => {
    resetFrame();
  }, [resetFrame]);

  // ---- Gestures ---------------------------------------------------------

  /**
   * After a zoom or a move: slide the photo back until it covers the
   * whole crop box again, so the crop never takes in the grey.
   */
  const settle = () => {
    'worklet';
    const iw = dispW * s.value;
    const ih = dispH * s.value;
    const maxX = cx.value - W / 2 + iw / 2;
    const minX = cx.value + cw.value - W / 2 - iw / 2;
    const maxY = cy.value - H / 2 + ih / 2;
    const minY = cy.value + ch.value - H / 2 - ih / 2;
    tx.value = withTiming(Math.min(maxX, Math.max(minX, tx.value)), SETTLE);
    ty.value = withTiming(Math.min(maxY, Math.max(minY, ty.value)), SETTLE);
  };

  const move = Gesture.Pan()
    .maxPointers(2)
    .onStart(() => {
      start.value = { ...start.value, tx: tx.value, ty: ty.value };
    })
    .onUpdate((event) => {
      tx.value = start.value.tx + event.translationX;
      ty.value = start.value.ty + event.translationY;
    })
    .onEnd(settle);

  const zoom = Gesture.Pinch()
    .onStart(() => {
      start.value = { ...start.value, s: s.value };
    })
    .onUpdate((event) => {
      // Never so small that the photo stops covering the crop box.
      const floor = Math.max(1, cw.value / Math.max(1, dispW), ch.value / Math.max(1, dispH));
      s.value = Math.min(MAX_ZOOM, Math.max(floor, start.value.s * event.scale));
    })
    .onEnd(settle);

  const photoGestures = Gesture.Simultaneous(move, zoom);

  /** Dragging one corner; the opposite corner stays where it is. */
  const cornerGesture = (corner: Corner) =>
    Gesture.Pan()
      .onStart(() => {
        start.value = {
          ...start.value,
          cx: cx.value,
          cy: cy.value,
          cw: cw.value,
          ch: ch.value,
        };
      })
      .onUpdate((event) => {
        const b = start.value;
        const isLeft = corner === 'tl' || corner === 'bl';
        const isTop = corner === 'tl' || corner === 'tr';

        // The photo's edges as drawn right now. The box stays inside.
        const iw = dispW * s.value;
        const ih = dispH * s.value;
        const imgL = W / 2 + tx.value - iw / 2;
        const imgT = H / 2 + ty.value - ih / 2;
        const imgR = imgL + iw;
        const imgB = imgT + ih;

        let left = b.cx;
        let top = b.cy;
        let right = b.cx + b.cw;
        let bottom = b.cy + b.ch;
        if (isLeft) left = Math.max(imgL, Math.min(right - MIN_CROP, b.cx + event.translationX));
        else right = Math.min(imgR, Math.max(left + MIN_CROP, right + event.translationX));
        if (isTop) top = Math.max(imgT, Math.min(bottom - MIN_CROP, b.cy + event.translationY));
        else bottom = Math.min(imgB, Math.max(top + MIN_CROP, bottom + event.translationY));

        let w = right - left;
        let h = bottom - top;
        if (ratio !== null) {
          // Locked shape: shrink whichever side is too long, and keep
          // the opposite corner pinned.
          if (w / h > ratio) w = h * ratio;
          else h = w / ratio;
          if (w < MIN_CROP || h < MIN_CROP) return;
          if (isLeft) left = right - w;
          if (isTop) top = bottom - h;
        }

        cx.value = left;
        cy.value = top;
        cw.value = w;
        ch.value = h;
      });

  // ---- Drawing ----------------------------------------------------------

  const photoStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: s.value }],
  }));

  const frameStyle = useAnimatedStyle(() => ({
    left: cx.value,
    top: cy.value,
    width: cw.value,
    height: ch.value,
  }));

  // The dimmed area outside the box, as four strips around it.
  const dimTop = useAnimatedStyle(() => ({ height: Math.max(0, cy.value) }));
  const dimBottom = useAnimatedStyle(() => ({ top: cy.value + ch.value }));
  const dimLeft = useAnimatedStyle(() => ({
    top: cy.value,
    height: ch.value,
    width: Math.max(0, cx.value),
  }));
  const dimRight = useAnimatedStyle(() => ({
    top: cy.value,
    height: ch.value,
    left: cx.value + cw.value,
  }));

  // ---- Actions ----------------------------------------------------------

  /** Rotate or flip: done to the file, then the frame starts over. */
  const transform = async (op: (photo: PickedPhoto) => Promise<PickedPhoto>) => {
    if (!working || busy) return;
    setBusy(true);
    try {
      setWorking(await op(working));
    } catch (error) {
      console.warn('[Loane] photo editor could not rotate or flip', error);
      Alert.alert('Loane', 'Could not change that photo. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const onReset = () => {
    if (busy) return;
    if (base && working !== base) setWorking(base);
    setShape('original');
    resetFrame();
  };

  const onCancel = () => {
    finishPhotoEdit(null);
    router.back();
  };

  const onDone = async () => {
    if (!working || busy) return;
    setBusy(true);
    try {
      const iw = dispW * s.value;
      const ih = dispH * s.value;
      const imgL = W / 2 + tx.value - iw / 2;
      const imgT = H / 2 + ty.value - ih / 2;
      const clamp = (v: number) => Math.min(1, Math.max(0, v));
      const rect = {
        x: clamp((cx.value - imgL) / iw),
        y: clamp((cy.value - imgT) / ih),
        width: clamp(cw.value / iw),
        height: clamp(ch.value / ih),
      };
      const whole =
        rect.x < WHOLE && rect.y < WHOLE && rect.width > 1 - WHOLE && rect.height > 1 - WHOLE;

      let result: PickedPhoto = working;
      if (!whole) result = await cropPhoto(working, rect);
      // Untouched: hand back the very same photo, so nothing is
      // re-encoded for no reason.
      finishPhotoEdit(result === base ? original : result);
      router.back();
    } catch (error) {
      console.warn('[Loane] photo editor could not save', error);
      setBusy(false);
      Alert.alert('Loane', 'Could not save that edit. Try again.');
    }
  };

  // A moment while the photo is read upright (see `base`).
  if (!working) {
    return (
      <Screen flush>
        <LoaneLoader fullScreen />
      </Screen>
    );
  }

  return (
    <Screen flush>
      <Header title="Edit photo" onBack={onCancel} />

      <View
        style={styles.stage}
        onLayout={(e) =>
          setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
        }
      >
        <GestureDetector gesture={photoGestures}>
          <View style={styles.fill}>
            {dispW > 0 ? (
              <Animated.View
                style={[
                  styles.photo,
                  { width: dispW, height: dispH, left: (W - dispW) / 2, top: (H - dispH) / 2 },
                  photoStyle,
                ]}
              >
                <Image source={{ uri: working.uri }} style={styles.fill} resizeMode="stretch" />
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>

        <Animated.View pointerEvents="none" style={[styles.dim, styles.dimTopBase, dimTop]} />
        <Animated.View pointerEvents="none" style={[styles.dim, styles.dimBottomBase, dimBottom]} />
        <Animated.View pointerEvents="none" style={[styles.dim, styles.dimLeftBase, dimLeft]} />
        <Animated.View pointerEvents="none" style={[styles.dim, styles.dimRightBase, dimRight]} />

        <Animated.View pointerEvents="box-none" style={[styles.frame, frameStyle]}>
          {/* Rule of thirds, the guide every camera app draws. */}
          <View pointerEvents="none" style={[styles.third, styles.thirdV, styles.thirdV1]} />
          <View pointerEvents="none" style={[styles.third, styles.thirdV, styles.thirdV2]} />
          <View pointerEvents="none" style={[styles.third, styles.thirdH, styles.thirdH1]} />
          <View pointerEvents="none" style={[styles.third, styles.thirdH, styles.thirdH2]} />

          {CORNERS.map((corner) => (
            <GestureDetector key={corner} gesture={cornerGesture(corner)}>
              <View
                style={[styles.handle, handlePosition[corner]]}
                accessibilityLabel="Drag to crop"
              >
                <View style={[styles.mark, markEdges[corner]]} />
              </View>
            </GestureDetector>
          ))}
        </Animated.View>
      </View>

      <Text variant="caption" tone="muted" style={styles.hint}>
        Drag a corner to crop. Pinch and drag the photo to frame it.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shapes}
      >
        {SHAPES.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={shape === option.value}
            onPress={() => setShape(option.value)}
          />
        ))}
      </ScrollView>

      <View style={styles.tools}>
        <Tool icon="refresh" label="Rotate" onPress={() => void transform(rotatePhoto)} />
        <Tool icon="swap-horizontal" label="Flip" onPress={() => void transform(flipPhoto)} />
        <Tool icon="arrow-undo" label="Reset" onPress={onReset} />
      </View>

      <View style={styles.footer}>
        <Button label="Cancel" variant="outline" onPress={onCancel} style={styles.footerButton} />
        <Button
          label="Done"
          onPress={() => void onDone()}
          loading={busy}
          style={styles.footerButton}
        />
      </View>
    </Screen>
  );
}

function Tool({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
    >
      <Icon name={icon} size={22} />
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
    </Pressable>
  );
}

const HANDLE = controls.minTapTarget;
const HANDLE_OFFSET = -HANDLE / 2;

const handlePosition = StyleSheet.create({
  tl: { left: HANDLE_OFFSET, top: HANDLE_OFFSET },
  tr: { right: HANDLE_OFFSET, top: HANDLE_OFFSET },
  bl: { left: HANDLE_OFFSET, bottom: HANDLE_OFFSET },
  br: { right: HANDLE_OFFSET, bottom: HANDLE_OFFSET },
});

/** Each corner mark is an L: two edges of a small square, facing out. */
const MARK_INSET = HANDLE / 2 - CORNER_LINE;
const markEdges = StyleSheet.create({
  tl: {
    left: MARK_INSET,
    top: MARK_INSET,
    borderLeftWidth: CORNER_LINE,
    borderTopWidth: CORNER_LINE,
  },
  tr: {
    right: MARK_INSET,
    top: MARK_INSET,
    borderRightWidth: CORNER_LINE,
    borderTopWidth: CORNER_LINE,
  },
  bl: {
    left: MARK_INSET,
    bottom: MARK_INSET,
    borderLeftWidth: CORNER_LINE,
    borderBottomWidth: CORNER_LINE,
  },
  br: {
    right: MARK_INSET,
    bottom: MARK_INSET,
    borderRightWidth: CORNER_LINE,
    borderBottomWidth: CORNER_LINE,
  },
});

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  stage: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: color.surface.muted,
  },
  photo: { position: 'absolute' },
  dim: { position: 'absolute', backgroundColor: color.scrim.behindPanel },
  dimTopBase: { left: 0, right: 0, top: 0 },
  dimBottomBase: { left: 0, right: 0, bottom: 0 },
  dimLeftBase: { left: 0 },
  dimRightBase: { right: 0 },
  frame: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: color.text.inverse,
  },
  third: { position: 'absolute', backgroundColor: color.text.inverse, opacity: 0.5 },
  thirdV: { top: 0, bottom: 0, width: StyleSheet.hairlineWidth },
  thirdV1: { left: '33.33%' },
  thirdV2: { left: '66.66%' },
  thirdH: { left: 0, right: 0, height: StyleSheet.hairlineWidth },
  thirdH1: { top: '33.33%' },
  thirdH2: { top: '66.66%' },
  handle: { position: 'absolute', width: HANDLE, height: HANDLE },
  mark: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: color.text.inverse,
  },
  hint: { textAlign: 'center', marginTop: spacing.sm },
  shapes: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  tools: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.md,
  },
  tool: {
    minWidth: controls.minTapTarget,
    minHeight: controls.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: 0.6 },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  footerButton: { flex: 1 },
});
