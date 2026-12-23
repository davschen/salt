import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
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

/** The cut being dragged: where its bar is across the strip, and in time. */
type Grab = { x: number; time: number };

/**
 * Part of the video as a strip of frames that slides along a track under a fixed playhead: a step,
 * or a step and the one before it with a bar between them, to drag to where it starts. Drag anywhere
 * else to scrub. When your thumb slows or rests, the strip stretches out around it, so the same
 * movement covers far less time; let go and it's back.
 */
export function Filmstrip({
  chapters,
  time,
  current,
  onScrubStart,
  onScrub,
  onGrab,
  onMove,
  onDrop,
  frames = [],
  hue,
}: {
  /** One, or two neighbours. */
  chapters: Chapter[];
  /** Video frames along the strip (real videos). */
  frames?: Frame[];
  /** Sample clips have no frames: their stand-in picture fills each chapter. */
  hue?: number;
  time: number;
  current: number;
  onScrubStart: () => void;
  /** Seconds to move the playhead by (negative is back). */
  onScrub: (delta: number) => void;
  /** The cut is picked up, dragged to a time, and let go. */
  onGrab: () => void;
  onMove: (time: number) => void;
  onDrop: () => void;
}) {
  const { width } = useWindowDimensions();
  const [holding, setHolding] = useState(false);
  const [fine, setFine] = useState(false);
  const [grab, setGrab] = useState<Grab | null>(null);
  const zoom = useEased(fine ? FINE : 1);
  const anchor = useEased(grab ? grab.x : width / 2, Boolean(grab));
  const pps = PPS * zoom;
  /** Where the strip's beginning is, across the screen. */
  const origin = anchor - (grab ? grab.time : time) * pps;
  const cut = chapters[1]?.start;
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
    .onBegin(onScrubStart)
    .onChange((e) => {
      if (!holding) setHolding(true);
      const speed = Math.abs(e.velocityX);
      // Not on the first move: every drag starts slow.
      if (holding && speed < SLOW) slowDown();
      else if (speed > FAST && fine) setFine(false);
      // Whether it's the bar is decided by where the finger came down.
      const barAt = cut === undefined ? null : origin + cut * pps;
      const onBar =
        grab ?? (!holding && barAt !== null && Math.abs(e.x - e.translationX - barAt) <= REACH);
      if (!onBar) return onScrub(-e.changeX / pps);
      if (!grab) {
        haptic('select');
        onGrab();
      }
      // From where the bar was, not where the finger is: they can be a little apart.
      const next = grab
        ? { x: grab.x + e.changeX, time: grab.time + e.changeX / pps }
        : { x: barAt! + e.translationX, time: cut! + e.translationX / pps };
      setGrab(next);
      onMove(next.time);
    })
    .onFinalize(() => {
      setHolding(false);
      setFine(false);
      if (grab) onDrop();
      setGrab(null);
    });

  const total = chapters.at(-1)?.end ?? 0;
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
              name above. */}
          {chapters.map((c, k) => {
            const left = c.start * pps + (k ? GAP / 2 : 0);
            const w = Math.max(
              8,
              (c.end - c.start) * pps - (k ? GAP / 2 : 0) - (k < chapters.length - 1 ? GAP / 2 : 0),
            );
            const on = k === current;
            return (
              <View key={c.key} className="absolute top-0 bottom-0" style={{ left, width: w }}>
                <Text
                  variant="badge"
                  tone={on ? 'text' : 'subtle'}
                  numberOfLines={1}
                  className="absolute inset-x-0 top-0 pl-1.5">
                  {c.name}
                </Text>
                <View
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
                </View>
              </View>
            );
          })}
          {/* The bar. The strip's own gesture takes the touches; VoiceOver moves it with a swipe up
              or down. */}
          {cut === undefined ? null : (
            <View
              pointerEvents="none"
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`Start of ${chapters[1].name}`}
              accessibilityValue={{ text: timecode(cut) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => {
                onMove(cut + (e.nativeEvent.actionName === 'increment' ? NUDGE : -NUDGE));
                onDrop();
              }}
              className="absolute bottom-0 h-12 w-11 items-center justify-center"
              style={{ left: cut * pps - REACH }}>
              <View
                className={`w-1.5 rounded-full border border-background bg-text ${grab ? 'h-12' : 'h-7'}`}
              />
            </View>
          )}
        </View>
        {grab ? null : (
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
