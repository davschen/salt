import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { logEvent } from '@/data';
import { haptic, SampleMedia, Text, useReducedMotion } from '@/ui';

import { timecode, type Chapter } from '@/lib/chapters';

import type { Frame } from './use-frames';

/** Filmstrip pixels per second of video. */
const PPS = 8;
/** How many times longer the strip gets for a precise drag. */
const FINE = 6;
/** Thumb speeds (points a second): slower than this the strip lengthens, faster than this it's
 * back to normal. In between it stays as it is, so it doesn't flicker. */
const SLOW = 70;
const FAST = 900;
/** Width of one frame in the strip (a 9:16 frame at the strip's 48pt height). */
export const FRAME_WIDTH = 27;
/** Seconds between frames, so they sit edge to edge. */
export const FRAME_STEP = FRAME_WIDTH / PPS;
/** The gap between chapters on the strip. */
const GAP = 4;
/** Half the width of a cut's touch area. */
const REACH = 22;
/** What VoiceOver moves a cut by, in seconds. */
const NUDGE = 0.5;

/** A cut being dragged: where its bar is across the strip, and in time. */
type Grab = { index: number; x: number; time: number };

/**
 * The video as a strip of frames that slides along a track under a fixed playhead, cut into
 * rounded chapter pieces:
 * drag to scrub, tap a chapter to select it. The chapter under the playhead has its name in
 * full-strength text. When your thumb slows or rests during a drag, the strip stretches out
 * around the playhead, so the same movement covers far less time; let go and it's back.
 * Every cut has a bar to drag it by: the bar follows your thumb, with the same stretching.
 * With `pick`, only those chapters are lit, to tap one.
 */
export function Filmstrip({
  chapters,
  time,
  current,
  selected,
  onScrubStart,
  onScrub,
  onSelect,
  onGrab,
  onMove,
  onDrop,
  pick = null,
  frames = [],
  hue,
}: {
  chapters: Chapter[];
  /** Video frames along the strip (real videos). */
  frames?: Frame[];
  /** Sample clips have no frames: their stand-in picture fills each chapter. */
  hue?: number;
  time: number;
  current: number;
  selected: number | null;
  onScrubStart: () => void;
  /** Seconds to move the playhead by (negative is back). */
  onScrub: (delta: number) => void;
  onSelect: (index: number) => void;
  /** A cut (the start of chapter `index`) is picked up, dragged to a time, and let go. */
  onGrab: (index: number) => void;
  onMove: (index: number, time: number) => void;
  onDrop: (index: number) => void;
  /** Choosing one of these chapters, the neighbours of the selected one. */
  pick?: number[] | null;
}) {
  const { width } = useWindowDimensions();
  // A drag that ends on a chapter must not count as a tap on it (that jumped to its start).
  const [dragged, setDragged] = useState(false);
  const [holding, setHolding] = useState(false);
  const [fine, setFine] = useState(false);
  const [grab, setGrab] = useState<Grab | null>(null);
  // Choosing a neighbour: the selected chapter in the middle, small enough to see both beside it.
  const between = pick && selected !== null ? chapters[selected] : undefined;
  const fits = between ? Math.min(1, (width * 0.5) / ((between.end - between.start) * PPS)) : 1;
  const zoom = useEased(fine ? FINE : fits);
  const middle = useEased(between ? (between.start + between.end) / 2 : time, !between);
  const anchor = useEased(grab ? grab.x : width / 2, Boolean(grab));
  const pps = PPS * zoom;
  /** Where the strip's beginning is, across the screen. */
  const origin = anchor - (grab ? grab.time : middle) * pps;
  /** The cut under a touch: the selected chapter's own first, else the nearest. */
  const cutAt = (x: number) => {
    let best = 0;
    let nearest = REACH;
    chapters.forEach((c, k) => {
      if (!k || pick) return;
      const off = Math.abs(origin + c.start * pps - x);
      // Between close cuts there's still room to scrub.
      const room =
        k === selected
          ? REACH
          : Math.min(REACH, (Math.min(c.end - c.start, c.start - chapters[k - 1].start) * pps) / 3);
      if (off > room) return;
      if (k === selected) [best, nearest] = [k, -1];
      else if (off < nearest) [best, nearest] = [k, off];
    });
    return best;
  };
  const slowDown = () => {
    if (fine) return;
    haptic('select');
    setFine(true);
  };
  const rest = useEffectEvent(slowDown);
  // A thumb held still sends nothing, so stillness is the time not having moved for a moment.
  useEffect(() => {
    if (!holding) return;
    const still = setTimeout(() => rest(), 140);
    return () => clearTimeout(still);
  }, [holding, time, grab?.x]);
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(4)
    .onBegin(() => {
      setDragged(false);
      onScrubStart();
    })
    .onChange((e) => {
      if (pick) return;
      // Decided by where the finger came down, once it moves: a tap there still selects.
      const index = grab ? grab.index : dragged ? 0 : cutAt(e.x - e.translationX);
      if (!dragged) setDragged(true);
      if (!holding) setHolding(true);
      const speed = Math.abs(e.velocityX);
      // Not on the first move: every drag starts slow.
      if (holding && speed < SLOW) slowDown();
      else if (speed > FAST && fine) setFine(false);
      if (!index) return onScrub(-e.changeX / pps);
      if (!grab) {
        haptic('select');
        onGrab(index);
      }
      // From where the bar was, not where the finger is: they can be a little apart.
      const next = grab
        ? { index, x: grab.x + e.changeX, time: grab.time + e.changeX / pps }
        : {
            index,
            x: origin + chapters[index].start * pps + e.translationX,
            time: chapters[index].start + e.translationX / pps,
          };
      setGrab(next);
      onMove(index, next.time);
    })
    .onFinalize(() => {
      setHolding(false);
      setFine(false);
      if (grab) onDrop(grab.index);
      setGrab(null);
    });

  const total = chapters.length ? chapters[chapters.length - 1].end : 0;
  // Sample clips have no frames: a run of stand-in pictures, each a little different, fills in.
  const stills = frames.length
    ? frames.map((f) => ({ time: f.time, image: f.image as Frame['image'] | null }))
    : hue === undefined
      ? []
      : Array.from({ length: Math.ceil(total / FRAME_STEP) }, (_, i) => ({
          time: i * FRAME_STEP,
          image: null,
        }));

  return (
    <GestureDetector gesture={pan}>
      <View className="h-18 overflow-hidden">
        {/* The track: a rail the whole width of the screen that the strip slides along. */}
        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-0 h-12 border-y border-secondary-subtle bg-secondary/40"
        />
        <View
          className="absolute top-0 bottom-0"
          style={{ left: 0, transform: [{ translateX: origin }] }}>
          {/* Each chapter is its own rounded piece of the strip, a small gap between them; its
              name above; outlined, the full height of the piece, when selected. */}
          {chapters.map((c, k) => {
            const left = c.start * pps + (k ? GAP / 2 : 0);
            const w = Math.max(
              8,
              (c.end - c.start) * pps - (k ? GAP / 2 : 0) - (k < chapters.length - 1 ? GAP / 2 : 0),
            );
            const on = k === current;
            return (
              <View
                key={c.key}
                className={`absolute top-0 bottom-0 ${pick && !pick.includes(k) ? 'opacity-40' : ''}`}
                style={{ left, width: w }}>
                <Text
                  variant="badge"
                  tone={on ? 'text' : 'subtle'}
                  numberOfLines={1}
                  className="absolute inset-x-0 top-0 pl-1.5">
                  {c.name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={c.name}
                  accessibilityState={{ selected: selected === k }}
                  onPress={() => {
                    if (dragged) setDragged(false);
                    else onSelect(k);
                  }}
                  // Pinned to the bottom like the track and playhead, so all three share their edges.
                  className="absolute inset-x-0 bottom-0 h-12 overflow-hidden rounded-sm bg-secondary">
                  {stills
                    .filter((f) => f.time + FRAME_STEP > c.start && f.time < c.end)
                    // Only what's on screen, or about to be: there are many when stretched.
                    .filter(
                      (f) =>
                        Math.abs(origin + f.time * pps - width / 2) < width + FRAME_WIDTH * zoom,
                    )
                    .map((f) => (
                      <View
                        key={f.time}
                        className="absolute top-0 bottom-0 overflow-hidden"
                        style={{
                          left: (f.time - c.start) * pps - (k ? GAP / 2 : 0),
                          width: FRAME_WIDTH * zoom,
                        }}>
                        {/* Stretched, the frame repeats rather than being blown up. */}
                        {Array.from({ length: Math.ceil(zoom) }, (_, n) => (
                          <View
                            key={n}
                            className="absolute top-0 bottom-0 overflow-hidden"
                            style={{ left: n * FRAME_WIDTH, width: FRAME_WIDTH }}>
                            {f.image ? (
                              <Image
                                source={f.image}
                                contentFit="cover"
                                accessible={false}
                                style={{ flex: 1 }}
                                onError={(e) => logEvent('error', 'frames', `image: ${e.error}`)}
                              />
                            ) : (
                              <SampleMedia
                                hue={
                                  (hue ?? 0) + ((Math.round(f.time / FRAME_STEP) * 37) % 90) - 45
                                }
                              />
                            )}
                          </View>
                        ))}
                      </View>
                    ))}
                  {selected === k ? (
                    <View
                      pointerEvents="none"
                      className="absolute inset-0 rounded-sm border-2 border-action"
                    />
                  ) : null}
                </Pressable>
              </View>
            );
          })}
          {/* The bars to drag cuts by. The strip's own gesture takes the touches (see `cutAt`);
              VoiceOver moves them with a swipe up or down. */}
          {pick
            ? null
            : chapters.slice(1).map((c, i) => (
                <View
                  key={c.key}
                  pointerEvents="none"
                  accessible
                  accessibilityRole="adjustable"
                  accessibilityLabel={`Start of ${c.name}`}
                  accessibilityValue={{ text: timecode(c.start) }}
                  accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                  onAccessibilityAction={(e) => {
                    const by = e.nativeEvent.actionName === 'increment' ? NUDGE : -NUDGE;
                    onMove(i + 1, c.start + by);
                    onDrop(i + 1);
                  }}
                  className="absolute bottom-0 h-12 w-11 items-center justify-center"
                  style={{ left: c.start * pps - REACH }}>
                  <View
                    className={`w-1.5 rounded-full border border-background bg-text ${grab?.index === i + 1 ? 'h-12' : 'h-7'}`}
                  />
                </View>
              ))}
        </View>
        {grab || pick ? null : (
          <View
            pointerEvents="none"
            className="absolute bottom-0 h-12 w-0.5 rounded-full bg-text"
            style={{ left: width / 2 - 1 }}
          />
        )}
      </View>
    </GestureDetector>
  );
}

/**
 * Follows `target`, easing to it over a moment (at once with Reduce Motion). While `now` it keeps
 * up exactly, and eases on from there afterwards.
 */
function useEased(target: number, now = false) {
  const still = useReducedMotion();
  const [value, setValue] = useState(target);
  const shown = useRef(target);
  // Before the screen is drawn, or it would flash at where it was before `now`.
  useLayoutEffect(() => {
    const show = (v: number) => {
      shown.current = v;
      setValue(v);
    };
    const start = shown.current;
    if (now || still) shown.current = target;
    if (now) return;
    show(still ? target : start);
    if (still || start === target) return;
    const began = Date.now();
    let frame = requestAnimationFrame(function step() {
      const t = Math.min(1, (Date.now() - began) / 220);
      show(start + (target - start) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, still, now]);
  return now ? target : value;
}
