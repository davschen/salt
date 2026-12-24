import { Gesture } from 'react-native-gesture-handler';
import { interpolate, makeMutable, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/*
 * A video that grows out of its picture to the full screen, comes loose in your hand, and flies back.
 * One set of numbers for the preview of a new recipe (`preview.ts`) and every recipe you open
 * (`recipe-layer.ts`): change it here and both change.
 *
 * Never animate a video's width or height: resizing a native one on every frame closed the app on the
 * owner's iPhone (2026-12-23). It's as big as on the full screen, and only scaled, inside a frame that
 * crops it (`FlyingVideo`).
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

/** Where a picture is: its middle, its size and its corners (`low`: the lower ones, when they differ). */
export type Spot = { x: number; y: number; w: number; h: number; r: number; low?: number };
type Size = { width: number; height: number };

/** As big as the video is on the full screen, which it covers. `shape` is its width over its height. */
export const wholeOf = (shape: number, { width, height }: Size): Size => ({
  width: Math.max(width, height * shape),
  height: Math.max(height, width / shape),
});

/*
 * Where things are now, as styles. They take the values themselves: an animated style only follows
 * the ones it reads with its own hands.
 */
/** The frame's size: its picture's at 0, all of the screen at 1. */
const sizeAt = (g: number, spot: { w: number; h: number }, { width, height }: Size) => {
  'worklet';
  return { width: spot.w + (width - spot.w) * g, height: spot.h + (height - spot.h) * g };
};
/**
 * The frame: a plain view, so it may change size. Its corners are its picture's at home and the
 * phone's own (`corner`) all the way open, so what you drag off looks like the screen itself. `round`:
 * how far they are, when that isn't `g`.
 */
export const frameAt = (g: number, spot: Spot, screen: Size, corner: number, round = g) => {
  'worklet';
  const { width, height } = sizeAt(g, spot, screen);
  const to = (from: number, all: number) => from + (all - from) * g;
  const turn = (own: number) => own + (corner - own) * round;
  const [high, low] = [turn(spot.r), turn(spot.low ?? spot.r)];
  return {
    ...{ width, height, borderTopLeftRadius: high, borderTopRightRadius: high },
    ...{ borderBottomLeftRadius: low, borderBottomRightRadius: low },
    transform: [
      { translateX: to(spot.x, screen.width / 2) - width / 2 },
      { translateY: to(spot.y, screen.height / 2) - height / 2 },
    ],
  };
};
/** The video in it: always as big as on the full screen, scaled to cover the frame, in its middle. */
export const insideAt = (g: number, spot: { w: number; h: number }, screen: Size, whole: Size) => {
  'worklet';
  const { width, height } = sizeAt(g, spot, screen);
  return {
    transform: [
      { translateX: (width - whole.width) / 2 },
      { translateY: (height - whole.height) / 2 },
      { scale: Math.max(width / whole.width, height / whole.height) },
    ],
  };
};
/**
 * The words and buttons, laid out for the full screen: part of the video, so as wide as the frame at
 * any size and held to its bottom. On a small picture they'd only be noise, so they come after a sixth
 * of the way.
 */
export const wordsAt = (g: number, spot: { w: number; h: number }, screen: Size) => {
  'worklet';
  const { width, height } = sizeAt(g, spot, screen);
  const scale = width / screen.width;
  return {
    opacity: interpolate(g, [1 / 6, 2 / 3], [0, 1], 'clamp'),
    transform: [
      { translateX: (width - screen.width) / 2 },
      { translateY: height - (scale * screen.height) / 2 - screen.height / 2 },
      { scale },
    ],
  };
};
/** In your hand. */
export const looseAt = (x: number, y: number, scale: number) => {
  'worklet';
  return { transform: [{ translateX: x }, { translateY: y }, { scale }] };
};
/** What keeps to the edges of the screen (‹): there once it's nearly open, and first to go. */
export const edgesAt = (g: number, scale: number) => {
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
