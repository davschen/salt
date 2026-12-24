import { Timer as TimerIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import type { Chapter } from '@/data';
import type { CookTimer } from '@/lib/cooks';
import { doneLine, left, timeLeft, timerColors } from '@/lib/timers';
import { Button, Text, useReducedMotion } from '@/ui';

/** The time, a few times a second while `on`: for anything counting down. Less often with `every` (ms). */
export function useNow(on = true, every = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    // At once too: it may have been off for hours.
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, every);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [on, every]);
  return now;
}

/** A timer's fill and text colour right now (see `timerColors`), from its `resting` fill. */
export function useTimerColors(ms: number, resting = '--color-secondary') {
  const [rest, due, over, dark, light] = useCSSVariable([
    resting,
    '--color-timer-due',
    '--color-timer-over',
    '--color-on-timer-dark',
    '--color-on-timer-light',
  ]) as string[];
  return timerColors(ms, { rest, due, over, dark, light });
}

const SIZE = 26;
const STROKE = 2.5;

/** How much of a timer is left, 1 to 0. */
export const partLeft = (timer: CookTimer, now: number) =>
  Math.max(0, Math.min(1, left(timer, now) / Math.max(1, timer.total)));

/** A ring that empties, clockwise from the top. */
export function Progress({
  size,
  stroke,
  part,
  ink,
}: {
  size: number;
  stroke: number;
  part: number;
  ink: string;
}) {
  const r = (size - stroke) / 2;
  const round = 2 * Math.PI * r;
  const circle = { cx: size / 2, cy: size / 2, r, stroke: ink, strokeWidth: stroke, fill: 'none' };
  return (
    <Svg width={size} height={size}>
      <Circle {...circle} strokeOpacity={0.2} />
      <Circle
        {...circle}
        strokeDasharray={`${round * part} ${round}`}
        // A round end would still show as a dot with nothing left.
        strokeLinecap={part > 0 ? 'round' : 'butt'}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

/** The ring that empties as the time goes, a clock inside; it wiggles in the last minute. */
export function Ring({ timer, now, ink }: { timer: CookTimer; now: number; ink: string }) {
  const ms = left(timer, now);
  const still = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(0));
  const wiggles = ms > 0 && ms < 60_000 && timer.paused === undefined && !still;
  useEffect(() => {
    if (!wiggles) return;
    const to = (toValue: number) =>
      Animated.timing(turn, { toValue, duration: 90, useNativeDriver: true });
    const loop = Animated.loop(
      Animated.sequence([to(1), to(-1), to(1), to(0), Animated.delay(900)]),
    );
    loop.start();
    return () => {
      loop.stop();
      turn.setValue(0);
    };
  }, [wiggles, turn]);
  return (
    <Animated.View
      style={{
        width: SIZE,
        height: SIZE,
        transform: [
          { rotate: turn.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] }) },
        ],
      }}>
      <Progress size={SIZE} stroke={STROKE} part={partLeft(timer, now)} ink={ink} />
      {/* Up a touch: the stopwatch's dial, not its button, belongs in the middle. */}
      <View className="absolute inset-0 items-center justify-center pb-0.75">
        <TimerIcon size={14} color={ink} strokeWidth={2.25} />
      </View>
    </Animated.View>
  );
}

/** Pulses while a finished timer waits to be tapped. */
function Pulse({ on, children }: { on: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const pulsing = on && !still;
  useEffect(() => {
    if (!pulsing) return;
    const to = (toValue: number) =>
      Animated.timing(scale, { toValue, duration: 420, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1.05), to(1)]));
    loop.start();
    return () => {
      loop.stop();
      scale.setValue(1);
    };
  }, [pulsing, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

/** A timer in a pill: an emptying ring, its label and time, in the colour of how close it is. */
export function TimerPill({
  timer,
  now,
  hint,
  onPress,
}: {
  timer: CookTimer;
  now: number;
  /** What tapping does, for screen readers. */
  hint?: string;
  /** None: only shows the time (a step's row in the Overview, which says which it is). */
  onPress?: () => void;
}) {
  const ms = left(timer, now);
  const { fill, ink } = useTimerColors(ms);
  const time = timeLeft(timer, now);
  const pill = (
    <View
      className="h-9 flex-row items-center gap-1.5 rounded-full pr-3.5 pl-1.5"
      style={{ backgroundColor: fill }}>
      <Ring timer={timer} now={now} ink={ink} />
      {onPress ? (
        <Text variant="label" numberOfLines={1} className="max-w-24" style={{ color: ink }}>
          {timer.label}
        </Text>
      ) : null}
      <Text variant="label" className="tabular-nums" style={{ color: ink }}>
        {time}
      </Text>
    </View>
  );
  if (!onPress) return pill;
  return (
    <Pulse on={ms <= 0 && !timer.heard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${timer.label}, ${ms <= 0 ? 'done' : time}`}
        accessibilityHint={hint}
        hitSlop={4}
        onPress={onPress}>
        {pill}
      </Pressable>
    </Pulse>
  );
}

/** A timer of another step that has just finished, opened out: what's ready and where to go. */
export function DoneBanner({
  timer,
  chapters,
  first,
  stepName,
  onGo,
  onMinute,
  onHeard,
}: {
  timer: CookTimer;
  chapters: Chapter[];
  /** The first real step's position. */
  first: number;
  /** "step 2", and the way there. None for the step you're on. */
  stepName?: string;
  onGo?: () => void;
  onMinute: () => void;
  onHeard: () => void;
}) {
  const { fill, ink } = useTimerColors(0);
  const still = useReducedMotion();
  const [open] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    Animated.spring(open, { toValue: 1, useNativeDriver: true, friction: 9 }).start();
  }, [open]);
  return (
    <Animated.View
      accessibilityLiveRegion="assertive"
      style={{
        opacity: open,
        transform: [
          { translateY: open.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) },
        ],
      }}>
      <Pressable
        accessibilityLabel={`${doneLine(timer, chapters, first)}. Stop the alarm`}
        accessibilityRole="button"
        onPress={onHeard}
        className="gap-3 rounded-lg p-3.5"
        style={{ backgroundColor: fill }}>
        <Text variant="subheading" style={{ color: ink }}>
          {doneLine(timer, chapters, first)}
        </Text>
        <View className="flex-row gap-2">
          {onGo ? <Button size="sm" label={`Go to ${stepName}`} onPress={onGo} /> : null}
          <Button size="sm" variant="secondary" label="+1 min" onPress={onMinute} />
        </View>
      </Pressable>
    </Animated.View>
  );
}
