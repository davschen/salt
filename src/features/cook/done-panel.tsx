import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Reanimated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import type { CookTimer } from '@/lib/cooks';
import { addMinute, agoWords } from '@/lib/timers';
import { haptic, Text, useReducedMotion } from '@/ui';

import { useTimerColors } from './timer-pill';
import { RING, TIME } from './video-size';

const Drawn = Reanimated.createAnimatedComponent(Circle);
const STROKE = 8;
/** The card's colour, and the ring filling once round. */
const TURNS = 300;
const FILLS = 600;
/** Come upon later than this after it ended, it just stands there. */
const FRESH = 2000;

/** The timer's card once it's done (owner, 2026-12-24): nothing else says so, and there's no video with it. */
export function DonePanel({
  recipeId,
  timer,
  now,
  size,
  title,
}: {
  recipeId: string;
  timer: CookTimer;
  now: number;
  /** The card's side. */
  size: number;
  /** "Simmer". */
  title: string;
}) {
  const { fill, ink } = useTimerColors(0);
  const due = useCSSVariable('--color-timer-due') as string;
  const still = useReducedMotion();
  const [fresh] = useState(() => Date.now() - timer.endsAt < FRESH);
  const turned = useSharedValue(fresh ? 0 : 1);
  const filled = useSharedValue(fresh && !still ? 0 : 1);
  useEffect(() => {
    turned.set(withTiming(1, { duration: TURNS }));
    filled.set(withTiming(1, { duration: FILLS }));
  }, [turned, filled]);
  const say = useEffectEvent(() => AccessibilityInfo.announceForAccessibility(`${title}, done`));
  useEffect(() => say(), []);

  const olive = useAnimatedStyle(() => ({ opacity: turned.get() }));
  const ring = size * RING;
  const r = (ring - STROKE) / 2;
  const round = 2 * Math.PI * r;
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - filled.get()) }));
  const circle = { cx: ring / 2, cy: ring / 2, r, stroke: ink, strokeWidth: STROKE, fill: 'none' };
  return (
    <View className="flex-1 items-center justify-center" style={{ backgroundColor: due }}>
      <Reanimated.View className="absolute inset-0" style={[{ backgroundColor: fill }, olive]} />
      <View className="items-center justify-center" style={{ width: ring, height: ring }}>
        <View className="absolute inset-0">
          <Svg width={ring} height={ring}>
            {/* A little less white than the words. */}
            <Drawn
              {...circle}
              strokeOpacity={0.78}
              strokeDasharray={`${round} ${round}`}
              animatedProps={drawn}
              transform={`rotate(-90 ${ring / 2} ${ring / 2})`}
            />
          </Svg>
        </View>
        <View className="items-center pt-5.5">
          <View accessible accessibilityLabel={`${title}, done`} className="items-center">
            <Text variant="label" numberOfLines={1} style={{ color: ink }}>
              {title}
            </Text>
            <Text variant="display" style={[TIME, { color: ink }]}>
              Done
            </Text>
            <Text variant="caption" className="tabular-nums" style={{ color: ink }}>
              {agoWords(now - timer.endsAt)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="+1 min"
            accessibilityHint="Sets the timer going again"
            hitSlop={4}
            onPress={() => {
              haptic('tap');
              addMinute(recipeId, timer.id);
            }}
            className="mt-4 h-9 justify-center rounded-full bg-on-timer-dark/28 px-3.75">
            <Text variant="label" style={{ color: ink }}>
              +1 min
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
