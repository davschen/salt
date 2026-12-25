import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { haptic } from '../haptics';
import { useReducedMotion } from '../reduced-motion';
import { momentAt, nudged, pieceAt, startOf } from '../scrub';
import { Text } from './text';

/** Between two pieces. */
const GAP = 3;
/** The bar's own height, and how much taller it is to a finger (44 in all). */
const TALL = 20;
/** `lift`: to the time over the finger, from the bar's own height (5 over what you see of it as you drag). */
const ROOM = { above: { up: 16, down: 8, lift: 15 }, below: { up: 6, down: 18, lift: 28 } };

/** Dragging the bar moves through the video. Times are seconds from the start of the bar. */
export type Scrub = {
  onStart: () => void;
  onMove: (at: number) => void;
  onEnd: (at: number) => void;
  /** What's over the finger, and what a screen reader says: "Step 2 · 0:41". */
  label: (at: number) => string;
  /** Stays inside the current piece, which takes the bar's whole width meanwhile (looping steps). */
  within?: boolean;
  /** Where the extra height for the finger goes: mostly above the bar, or mostly below. */
  room?: keyof typeof ROOM;
};

/**
 * Chapter bar: one piece per chapter, sized by its length. Chapters already played are brighter,
 * the playing one is thicker and fills as it plays. Drawn in the text color, so on video (inside
 * OnVideo) it is cream and on the page it is ink. With `scrub`, drag (or tap) it to move through
 * the video; it wins over any other swipe that starts on it.
 */
export type ChapterBarProps = {
  /** Length of each chapter, in seconds. */
  spans: number[];
  /** Index of the playing chapter. */
  current: number;
  /** How far through the playing chapter, 0 to 1. */
  progress?: number;
  /** The playhead as it moves, and what it says where the bar starts (0). The bar then fills by
   * itself, without the screen being redrawn. */
  clock?: SharedValue<number>;
  origin?: number;
  /** The playing piece still has to load: it shimmers. */
  loading?: boolean;
  scrub?: Scrub;
};

export function ChapterBar({
  spans,
  current,
  progress = 0,
  clock,
  origin = 0,
  loading = false,
  scrub,
}: ChapterBarProps) {
  const [width, setWidth] = useState(1);
  /** The moment under the finger, while there's one. */
  const [held, setHeld] = useState<number | null>(null);
  const within = scrub?.within ? current : undefined;

  // The current piece takes the whole bar while it's dragged inside.
  const [stretch] = useState(() => new Animated.Value(0));
  const still = useReducedMotion();
  const wide = held !== null && within !== undefined;
  useEffect(() => {
    const toValue = wide ? 1 : 0;
    if (still) stretch.setValue(toValue);
    else Animated.timing(stretch, { toValue, duration: 160, useNativeDriver: false }).start();
  }, [wide, still, stretch]);

  const shown = held === null || wide ? { index: current, progress } : pieceAt(spans, held);
  const filled =
    wide && held !== null
      ? (held - startOf(spans, current)) / Math.max(0.1, spans[current])
      : shown.progress;

  const bar = (
    <View className="flex-row items-center" style={{ height: TALL }} pointerEvents="none">
      {spans.map((span, i) => {
        const on = i === shown.index;
        const size = Math.max(span, 0.5);
        const last = i === spans.length - 1;
        return (
          <Animated.View
            key={i}
            style={{
              flexBasis: 0,
              flexGrow: stretch.interpolate({
                inputRange: [0, 1],
                outputRange: [size, i === current ? Math.max(size, 1) : 0],
              }),
              marginRight: last
                ? 0
                : stretch.interpolate({ inputRange: [0, 1], outputRange: [GAP, 0] }),
            }}>
            <View
              className={`overflow-hidden rounded-full ${i < shown.index ? 'bg-text/60' : 'bg-text/45'} ${
                held === null ? (on ? 'h-1.5' : 'h-1') : on ? 'h-2.5' : 'h-1.5'
              }`}>
              {on && loading ? <Shimmer still={still} /> : null}
              {on && clock && held === null ? (
                <Filling clock={clock} from={origin + startOf(spans, i)} length={span} />
              ) : on ? (
                <View
                  className="h-full rounded-full bg-text"
                  style={{ width: `${Math.max(0, Math.min(1, filled)) * 100}%` }}
                />
              ) : null}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
  if (!scrub) return bar;

  const under = (x: number) => momentAt(x, width, spans, within);
  const pan = Gesture.Pan()
    .runOnJS(true)
    // At once: a swipe that starts here is never anyone else's.
    .minDistance(0)
    .onBegin(({ x }) => {
      setHeld(under(x));
      scrub.onStart();
      scrub.onMove(under(x));
    })
    .onUpdate(({ x }) => {
      const at = under(x);
      if (held !== null && pieceAt(spans, at).index !== pieceAt(spans, held).index && !wide)
        haptic('select');
      setHeld(at);
      scrub.onMove(at);
    })
    .onFinalize(({ x }) => {
      scrub.onEnd(held ?? under(x));
      setHeld(null);
    });

  const begins = startOf(spans, current);
  const now = begins + progress * (spans[current] ?? 0);
  const { up, down, lift } = ROOM[scrub.room ?? 'above'];
  const x =
    held === null
      ? 0
      : wide
        ? filled * width
        : (held / Math.max(0.1, startOf(spans, spans.length))) * width;
  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={scrub.within ? 'Place in this step' : 'Chapters'}
        accessibilityValue={{ text: scrub.label(now) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          scrub.onStart();
          scrub.onEnd(
            nudged(
              spans,
              clock ? clock.get() - origin : now,
              e.nativeEvent.actionName === 'increment' ? 1 : -1,
              within,
            ),
          );
        }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          ...{ paddingTop: up, paddingBottom: down, marginTop: -up, marginBottom: -down },
        }}>
        {bar}
        {held === null ? null : (
          <Over x={x} width={width} bottom={down + TALL + lift} text={scrub.label(held)} />
        )}
      </View>
    </GestureDetector>
  );
}

/** The playing piece's fill, moved by the clock alone. */
function Filling({
  clock,
  from,
  length,
}: {
  clock: SharedValue<number>;
  from: number;
  length: number;
}) {
  const filled = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, (clock.get() - from) / Math.max(0.1, length))) * 100}%`,
  }));
  return (
    <Reanimated.View style={[{ height: '100%' }, filled]}>
      <View className="flex-1 rounded-full bg-text" />
    </Reanimated.View>
  );
}

/** A light that runs along a piece while it loads; just a lighter piece with less motion. */
function Shimmer({ still }: { still: boolean }) {
  const at = useSharedValue(0);
  useEffect(() => {
    if (!still) at.set(withRepeat(withTiming(1, { duration: 1000 }), -1));
  }, [at, still]);
  const run = useAnimatedStyle(() => ({ left: `${at.get() * 140 - 40}%` }));
  if (still) return <View className="absolute inset-0 bg-text/40" />;
  return (
    <Reanimated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: '40%' }, run]}>
      <View className="flex-1 rounded-full bg-text/60" />
    </Reanimated.View>
  );
}

/** The time over the finger, never past the bar's ends. */
function Over({
  x,
  width,
  bottom,
  text,
}: {
  x: number;
  width: number;
  bottom: number;
  text: string;
}) {
  const [own, setOwn] = useState(0);
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setOwn(e.nativeEvent.layout.width)}
      className={`absolute rounded-full bg-scrim px-3 py-1.5 ${own ? '' : 'opacity-0'}`}
      style={{ bottom, left: Math.max(0, Math.min(width - own, x - own / 2)) }}>
      <Text variant="label" numberOfLines={1} className="tabular-nums">
        {text}
      </Text>
    </View>
  );
}
