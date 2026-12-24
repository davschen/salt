import { Gesture } from 'react-native-gesture-handler';
import { interpolate, makeMutable, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/*
 * A video that grows out of its picture to the full screen, comes loose in your hand, and flies back.
 * One set of numbers for the preview of a new recipe (`preview.ts`) and every recipe you open
 * (`recipe-layer.ts`): change it here and both change.
 *
 * Never animate a width or a height here, of the video or of anything round it: resizing a native
 * video on every frame closed the app on the owner's iPhone, and resizing the frame with the player in
 * it froze it (both 2026-12-23). Everything is as big as on the full screen, and only moved and scaled
 * behind two windows that crop it (`FlyingVideo`).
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
/**
 * The frame's size: its picture's at 0, all of the screen at 1. `scale` is how wide that is of the
 * screen, and `long` its height before that scale: never more than the screen's, as no picture is
 * narrower for its height than a phone.
 */
const sizeAt = (g: number, spot: { w: number; h: number }, { width, height }: Size) => {
  'worklet';
  const wide = spot.w + (width - spot.w) * g;
  const high = spot.h + (height - spot.h) * g;
  const scale = wide / width;
  return { wide, high, scale, long: Math.min(height, high / scale) };
};
/**
 * The frame, as two windows as big as the screen. The upper one, moved and scaled to the frame, cuts
 * its top and sides; the lower one, in it, is slid up until its bottom is the frame's. Corners are the
 * picture's at home and the phone's own (`corner`) all the way open, so what you drag off looks like the
 * screen itself. `round`: how far they are, when that isn't `g`.
 */
export const frameAt = (g: number, spot: Spot, screen: Size, corner: number, round = g) => {
  'worklet';
  const { high, scale } = sizeAt(g, spot, screen);
  const to = (from: number, all: number) => from + (all - from) * g;
  return {
    borderRadius: (spot.r + (corner - spot.r) * round) / scale,
    transform: [
      { translateX: to(spot.x, screen.width / 2) - screen.width / 2 },
      // Scaled round its middle, with its top on the frame's.
      {
        translateY: to(spot.y, screen.height / 2) - high / 2 - (screen.height * (1 - scale)) / 2,
      },
      { scale },
    ],
  };
};
export const lowerAt = (
  g: number,
  spot: Omit<Spot, 'x' | 'y'>,
  screen: Size,
  corner: number,
  round = g,
) => {
  'worklet';
  const { scale, long } = sizeAt(g, spot, screen);
  const low = spot.low ?? spot.r;
  return {
    borderRadius: (low + (corner - low) * round) / scale,
    transform: [{ translateY: long - screen.height }],
  };
};
/** The video in them: always as big as on the full screen, scaled to cover the frame, in its middle. */
export const insideAt = (g: number, spot: { w: number; h: number }, screen: Size, whole: Size) => {
  'worklet';
  const { long } = sizeAt(g, spot, screen);
  return {
    transform: [
      { translateX: (screen.width - whole.width) / 2 },
      { translateY: screen.height - long / 2 - whole.height / 2 },
      { scale: Math.max(screen.width / whole.width, long / whole.height) },
    ],
  };
};
/** The words and buttons: on a small picture they'd only be noise, so they come after a sixth of the way. */
export const fadeAt = (g: number) => {
  'worklet';
  return interpolate(g, [1 / 6, 2 / 3], [0, 1], 'clamp');
};
/** The same when the title flies by itself: it comes past where they are, so they wait for it. */
export const lateFadeAt = (g: number) => {
  'worklet';
  return interpolate(g, [0.75, 1], [0, 1], 'clamp');
};
/**
 * The words when they're not in the frame but on a page over it (the preview's): laid out for the full
 * screen, as wide as the frame at any size and held to its bottom.
 */
export const wordsAt = (g: number, spot: { w: number; h: number }, screen: Size) => {
  'worklet';
  const { wide, high, scale } = sizeAt(g, spot, screen);
  return {
    opacity: fadeAt(g),
    transform: [
      { translateX: (wide - screen.width) / 2 },
      { translateY: high - (scale * screen.height) / 2 - screen.height / 2 },
      { scale },
    ],
  };
};
/** Where a title's box begins, and how big its letters are. */
export type Place = { x: number; y: number; size: number };
/**
 * The title, between its place by the picture (`from`) and the one in the player (`to`). It's drawn twice,
 * in the page's type and the player's (`own`: the size this one is set in), always at the same place
 * and as big as the other, so one turns into the other without letters stretching. From its upper left.
 */
export const titleAt = (g: number, from: Place, to: Place, own: number) => {
  'worklet';
  const between = (a: number, b: number) => a + (b - a) * g;
  return {
    transform: [
      { translateX: between(from.x, to.x) },
      { translateY: between(from.y, to.y) },
      { scale: between(from.size, to.size) / own },
    ],
  };
};
/** How much of it is the player's by now: it turns as the lower edge of the video passes it. */
export const turnedAt = (g: number, from: Place, to: Place, spot: Spot, screen: Size) => {
  'worklet';
  // How far under that edge its first line is by the picture, and above it in the player.
  const under = from.y + from.size / 2 - (spot.y + spot.h / 2);
  const above = screen.height - (to.y + to.size / 2);
  const passes = Math.max(0.08, under / Math.max(1, under + above));
  return interpolate(g, [passes - 0.06, passes + 0.06], [0, 1], 'clamp');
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

/** Which ways take a video off, besides to the right: `down`, or `any` when up and down turn no page. */
export type Ways = 'right' | 'down' | 'any';

/**
 * Dragged right (or down, or up), the video comes loose: it follows the finger and gets smaller, over the
 * page it came from. Let go and it glides back into its place there; a tiny, slow drag goes nowhere.
 */
export function flightDrag(
  { grown, loose, placed, gone }: Flight,
  {
    enabled,
    ways,
    width,
    onStart,
    onStay,
    onHome,
    onLanded,
  }: {
    enabled: boolean;
    ways: Ways;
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
  const pan = {
    right: () => drag.failOffsetY([-15, 15]),
    down: () => drag.activeOffsetY(16).failOffsetY(-12),
    any: () => drag.activeOffsetY([-16, 16]),
  }[ways]();
  return pan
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
      // Up counts as down does, where it counts at all.
      const turned = ways === 'any' && translationY < 0 ? -1 : 1;
      const far = translationY * turned;
      const under =
        ways !== 'right' && (far > width * 0.25 || (far > 20 && velocityY * turned > 500));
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
