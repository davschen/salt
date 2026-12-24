import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Moving, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { errorText, logEvent } from '@/data';
import { timecode } from '@/lib/chapters';
import { haptic, Thumb, useReducedMotion } from '@/ui';

import { picturesAt } from './read-frames';
import type { Picture } from './use-pictures';

/** Never the very end, where a video may have nothing left to show. */
const END = 0.15;
/** What a swipe up or down moves it by with VoiceOver, in seconds. */
const NUDGE = 0.5;
/** Held this long (ms) within this many points of one place, the strip opens up. */
const [HOLD, NEAR] = [1000, 6];
/** Opened up, its width is this much of the video (seconds), in this many pictures. */
const [FINE, FINE_FILM] = [2, 9];
/** Frames a second, near enough: what one tick is. */
const FPS = 30;
/** This close to the strip's edge (points), it slides on: a frame every so often (ms). */
const [EDGE, SLIDE] = [8, 60];
const OPENS = 220;

/** The strip opened up: with the frame at `left` it's at the moment `t`. */
export type Fine = { left: number; t: number };

/** The moment with the frame at `left`, to a frame of the video, never outside it. */
export function fineAt(fine: Fine, left: number, track: number, last: number) {
  const t = fine.t + ((left - fine.left) / track) * FINE;
  return Math.max(0, Math.min(last, Math.round(t * FPS) / FPS));
}

/**
 * The whole video as a strip, with a frame to drag along it. Hold still for a second and it opens up
 * round that moment, to go frame by frame; let go and it closes again.
 */
export function FilmStrip({
  uri,
  width,
  frame,
  duration,
  at,
  pictures,
  picture,
  onGrab,
  onMove,
  onDrop,
  onFrame,
  onNudge,
}: {
  /** The video's file on the phone, to read the pictures between those there are. */
  uri?: string;
  width: number;
  /** The frame's width: as big as one of Salt's picks. */
  frame: number;
  duration: number;
  at: number;
  pictures: (Picture | undefined)[];
  /** What's in the frame. */
  picture?: Picture;
  onGrab: () => void;
  onMove: (time: number) => void;
  onDrop: (time: number) => void;
  /** Exactly this frame of the video. */
  onFrame: (time: number) => void;
  /** Straight to a moment: a tap, or a little further with VoiceOver. */
  onNudge: (time: number) => void;
}) {
  const last = Math.max(0, duration - END);
  const within = (t: number) => Math.max(0, Math.min(last, t));
  const track = Math.max(1, width - frame);
  const onTrack = (left: number) => Math.max(0, Math.min(track, left));
  const place = last ? (within(at) / last) * track : 0;
  /** To a tenth of a second. */
  const timeAt = (left: number) => Math.round(within((left / track) * last) * 10) / 10;

  /** Where the frame was when the finger, at `x`, took it. */
  const [grab, setGrab] = useState<{ left: number; x: number } | null>(null);
  const [finger, setFinger] = useState(0);
  /** Where the finger has been still. */
  const [still, setStill] = useState<number | null>(null);
  const [fine, setFine] = useState<Fine | null>(null);
  const x = fine ? onTrack(fine.left + ((at - fine.t) / FINE) * track) : place;

  /** Takes the frame along; from beside it, it comes to the finger. */
  const take = (down: number) => {
    const inside = down >= place && down <= place + frame;
    const left = inside ? place : onTrack(down - frame / 2);
    setGrab({ left, x: down });
    onGrab();
    const t = inside ? at : timeAt(left);
    if (!inside) onMove(t);
    return { left, t };
  };
  const toFrame = (t: number) => {
    if (t === at) return;
    haptic('select');
    onFrame(t);
  };

  const open = useEffectEvent((down: number) => {
    const from = grab ? { left: place, t: at } : take(down);
    // From here on the frame is where the finger has it now.
    setGrab({ left: from.left, x: down });
    setFinger(down);
    setFine(from);
    haptic('select');
    onDrop(from.t);
  });
  const isFine = Boolean(fine);
  useEffect(() => {
    if (still === null || isFine) return;
    const id = setTimeout(() => open(still), HOLD);
    return () => clearTimeout(id);
  }, [still, isFine]);

  // At an edge the video goes on under the frame.
  const left = grab ? grab.left + finger - grab.x : 0;
  const edge = !fine ? 0 : left <= EDGE ? -1 : left >= track - EDGE ? 1 : 0;
  const slide = useEffectEvent(() => {
    if (!fine) return;
    const next = { ...fine, t: fine.t + edge / FPS };
    const t = fineAt(next, onTrack(left), track, last);
    if (t === at) return;
    setFine(next);
    toFrame(t);
  });
  useEffect(() => {
    if (!edge) return;
    const id = setInterval(() => slide(), SLIDE);
    return () => clearInterval(id);
  }, [edge]);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(2)
    .onBegin((e) => setStill(e.x))
    .onStart((e) => {
      if (grab) return;
      haptic('select');
      take(e.x - e.translationX);
    })
    .onUpdate((e) => {
      setFinger(e.x);
      if (still === null || Math.abs(e.x - still) > NEAR) setStill(e.x);
      if (!grab) return;
      const to = grab.left + e.x - grab.x;
      if (fine) toFrame(fineAt(fine, onTrack(to), track, last));
      else onMove(timeAt(to));
    })
    .onFinalize(() => {
      setStill(null);
      setGrab(null);
      setFine(null);
      if (grab && !fine) onDrop(at);
    });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e, ok) => {
      if (!ok) return;
      haptic('select');
      onNudge(timeAt(e.x - frame / 2));
    });

  // It opens up from where the frame is; closing, the frame slides back to its place in the whole.
  const calm = useReducedMotion();
  const [origin, setOrigin] = useState(0);
  if (fine && origin !== fine.left + frame / 2) setOrigin(fine.left + frame / 2);
  const opened = useSharedValue(0);
  const slid = useSharedValue(x);
  useEffect(() => {
    opened.set(withTiming(isFine ? 1 : 0, { duration: OPENS }));
  }, [isFine, opened]);
  const [wasFine, setWasFine] = useState(false);
  useEffect(() => {
    slid.set(wasFine && !isFine && !calm ? withTiming(x, { duration: OPENS }) : x);
  }, [x, isFine, wasFine, calm, slid]);
  if (isFine && !wasFine) setWasFine(true);
  if (grab && !isFine && wasFine) setWasFine(false);
  const stretch = (by: number) => {
    'worklet';
    return calm ? [] : [{ translateX: (origin - width / 2) * (1 - by) }, { scaleX: by }];
  };
  const whole = useAnimatedStyle(() => ({
    opacity: 1 - opened.get(),
    transform: stretch(1 + opened.get() * 2),
  }));
  const close = useAnimatedStyle(() => ({
    opacity: opened.get(),
    transform: stretch(0.3 + opened.get() * 0.7),
  }));
  const frameStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slid.get() }] }));

  // The pictures lie as the frame goes: its middle over the moment.
  const cells = fine
    ? Array.from({ length: FINE_FILM }, (_, i) => {
        const middle = ((i + 0.5) / FINE_FILM) * width - frame / 2;
        const t = fine.t + ((middle - fine.left) / track) * FINE;
        return t < 0 || t > last ? null : Math.round(t * FPS) / FPS;
      })
    : [];
  const between = useFrames(uri, fine ? Math.floor(fine.t) : null, last);
  const inFrame = (fine && between(at)) || picture;

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <View className="flex-1">
        <View pointerEvents="none" className="flex-1 overflow-hidden rounded-md bg-secondary">
          <Moving.View className="absolute inset-0 flex-row" style={whole}>
            {pictures.map((p, i) => (
              <Cell key={i} picture={p} />
            ))}
          </Moving.View>
          <Moving.View className="absolute inset-0 flex-row" style={close}>
            {cells.map((t, i) =>
              t === null ? (
                <View key={i} className="flex-1" />
              ) : (
                <Cell key={i} picture={between(t) ?? picture} />
              ),
            )}
          </Moving.View>
        </View>
        <Moving.View
          accessible
          accessibilityRole="adjustable"
          pointerEvents="none"
          accessibilityLabel="Moment"
          accessibilityValue={{ text: timecode(at) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) =>
            onNudge(within(at + (nativeEvent.actionName === 'increment' ? NUDGE : -NUDGE)))
          }
          className="absolute -inset-y-0.75 left-0 overflow-hidden rounded-lg border-3 border-action bg-background"
          style={[{ width: frame }, frameStyle]}>
          <Thumb
            poster={inFrame?.uri}
            cacheKey={inFrame?.name}
            keep={false}
            iconSize={16}
            instant={isFine}
          />
        </Moving.View>
      </View>
    </GestureDetector>
  );
}

const Cell = ({ picture }: { picture?: Picture }) => (
  <View className="flex-1 bg-secondary">
    <Thumb poster={picture?.uri} cacheKey={picture?.name} keep={false} iconSize={16} />
  </View>
);

/** Pictures a second, read round where the strip is open. */
const RATE = 6;
/**
 * More pictures round one second of the video, for while the strip is open there: the nearest one to a
 * moment, if it's near enough. None for a posted recipe, whose video isn't on the phone.
 */
function useFrames(uri: string | undefined, second: number | null, last: number) {
  const [read, setRead] = useState<{ time: number; picture: Picture }[]>([]);
  useEffect(() => {
    if (second === null || !uri || uri.startsWith('http')) return;
    let live = true;
    const from = Math.max(0, second - 1.5);
    const times = Array.from({ length: 4 * RATE }, (_, i) => from + i / RATE).filter(
      (t) => t <= last,
    );
    picturesAt(uri, times).then(
      (found) => {
        if (!live) return;
        setRead(
          found.map(({ time, jpeg }) => ({
            time,
            picture: {
              uri: `data:image/jpeg;base64,${jpeg}`,
              name: `${uri}@${time.toFixed(2)}`,
            },
          })),
        );
      },
      (e: unknown) => logEvent('error', 'frames', errorText(e)),
    );
    return () => {
      live = false;
    };
  }, [uri, second, last]);
  return (t: number) => {
    const near = read.reduce<(typeof read)[number] | undefined>(
      (best, r) => (!best || Math.abs(r.time - t) < Math.abs(best.time - t) ? r : best),
      undefined,
    );
    return near && Math.abs(near.time - t) < 1 / RATE ? near.picture : undefined;
  };
}
