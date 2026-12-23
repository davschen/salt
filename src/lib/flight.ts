import { Gesture } from 'react-native-gesture-handler';
import { interpolate, makeMutable, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/*
 * A video that grows out of its picture to the full screen, comes loose in your hand, and flies back.
 * One set of numbers for the preview of a new recipe (`preview.ts`) and every recipe you open
 * (`recipe-layer.ts`): change it here and both change.
 *
 * Nothing animates a width or a height: resizing a native video on every frame closed the app on the
 * owner's iPhone (2026-12-23). The video is as big as on the full screen, and only scaled, inside a
 * frame that crops it (`FlyingVideo`).
 */
export const makeFlight = () => ({
  /** The video's size: 0 in its picture, 1 the full screen. */
  grown: makeMutable(0),
  /** The video in your hand. */
  loose: { x: makeMutable(0), y: makeMutable(0), scale: makeMutable(1) },
  /** There's a picture to go home to. Without one it shrinks a little and fades (`gone`). */
  placed: makeMutable(true),
  gone: makeMutable(0),
});
export type Flight = ReturnType<typeof makeFlight>;

export const GROW = 300;
/** One for everything that flies home, without swinging past it. */
const SPRING = { duration: 420, dampingRatio: 1 };

/** Where a picture is: its middle, its size and its corners. */
export type Spot = { x: number; y: number; w: number; h: number; r: number };
type Size = { width: number; height: number };

/** As big as the video is on the full screen, which it covers. `shape` is its width over its height. */
export const wholeOf = (shape: number, { width, height }: Size): Size => ({
  width: Math.max(width, height * shape),
  height: Math.max(height, width / shape),
});

/*
 * Where things are now, as styles. They take the values themselves: an animated style only follows
 * the ones it reads with its own hands. The frame is `screen.width` by `full`, before it's scaled.
 */
/** The frame: in its picture at 0, all of the screen at 1. */
export const frameAt = (g: number, spot: Spot, screen: Size, full: number) => {
  'worklet';
  const { width, height } = screen;
  const to = (from: number, all: number) => from + (all - from) * g;
  return {
    borderRadius: (to(spot.r, 0) * width) / spot.w,
    transform: [
      { translateX: to(spot.x, width / 2) - width / 2 },
      { translateY: to(spot.y, height / 2) - full / 2 },
      { scaleX: to(spot.w, width) / width },
      { scaleY: to(spot.h, height) / full },
    ],
  };
};
/** Covers the frame at any size, and undoes the frame's stretch so the picture keeps its shape. */
export const insideAt = (g: number, spot: Spot, screen: Size, full: number, whole: Size) => {
  'worklet';
  const wide = spot.w + (screen.width - spot.w) * g;
  const high = spot.h + (screen.height - spot.h) * g;
  const scale = Math.max(wide / whole.width, high / whole.height);
  return {
    transform: [{ scaleX: (scale * screen.width) / wide }, { scaleY: (scale * full) / high }],
  };
};
/** In your hand: rounder the smaller it gets. */
export const looseAt = (x: number, y: number, scale: number) => {
  'worklet';
  return {
    borderRadius: Math.min(28, (1 - scale) * 200) / scale,
    transform: [{ translateX: x }, { translateY: y }, { scale }],
  };
};
/** The words and buttons come once the video is nearly there, and go first. */
export const wordsAt = (g: number, scale: number) => {
  'worklet';
  return interpolate(g, [0.6, 1], [0, 1], 'clamp') * interpolate(scale, [0.97, 1], [0, 1], 'clamp');
};

/** Without a finger: into its picture, or away. `landed` runs once it's there. `still`: only fades. */
export function flyHome({ grown, placed, loose, gone }: Flight, landed: () => void, still = false) {
  if (placed.get()) grown.set(withTiming(0, { duration: GROW }, () => scheduleOnRN(landed)));
  else {
    if (!still) loose.scale.set(withTiming(0.85, { duration: GROW }));
    gone.set(withTiming(1, { duration: GROW }, () => scheduleOnRN(landed)));
  }
}

/**
 * Dragged right (or down), the video comes loose: it follows the finger and gets smaller, over the
 * page it came from. Let go and it glides back into its place there; a tiny, slow drag goes nowhere.
 */
export function flightDrag(
  { grown, loose, placed, gone }: Flight,
  {
    enabled,
    down,
    width,
    onStart,
    onStay,
    onHome,
    onLanded,
  }: {
    enabled: boolean;
    /** Downward counts too. */
    down: boolean;
    width: number;
    /** These two on the UI thread: it comes loose, and it's back over everything. */
    onStart: () => void;
    onStay: () => void;
    /** On its way home, and there. */
    onHome: () => void;
    onLanded: () => void;
  },
) {
  const drag = Gesture.Pan().enabled(enabled).activeOffsetX(16).failOffsetX(-12);
  return (down ? drag.activeOffsetY(16).failOffsetY(-12) : drag.failOffsetY([-15, 15]))
    .onStart(() => {
      onStart();
    })
    .onUpdate(({ translationX, translationY }) => {
      loose.x.set(Math.max(0, translationX));
      loose.y.set(translationY);
      const far = Math.hypot(Math.max(0, translationX), translationY) / width;
      loose.scale.set(1 - 0.45 * Math.min(1, far));
    })
    .onEnd(({ translationX, translationY, velocityX, velocityY }) => {
      const right = translationX > width * 0.2 || (translationX > 20 && velocityX > 500);
      const under = down && (translationY > width * 0.25 || (translationY > 20 && velocityY > 500));
      const home = right || under;
      if (home) scheduleOnRN(onHome);
      if (home && !placed.get()) {
        loose.scale.set(withTiming(loose.scale.get() * 0.85, { duration: GROW }));
        gone.set(withTiming(1, { duration: GROW }, () => scheduleOnRN(onLanded)));
        return;
      }
      loose.x.set(withSpring(0, { ...SPRING, velocity: velocityX }));
      loose.y.set(withSpring(0, { ...SPRING, velocity: velocityY }));
      if (home) {
        loose.scale.set(withSpring(1, SPRING));
        grown.set(withSpring(0, SPRING, () => scheduleOnRN(onLanded)));
      } else
        loose.scale.set(
          withSpring(1, SPRING, (done) => {
            if (done) onStay();
          }),
        );
    });
}
