import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import { haptic, Text } from '@/ui';

/** From the screen's edge to the pill, between two choices, and round a choice's words (`px-3`). */
const [SIDE, GAP, PAD] = [20, 4, 12];
/** The one in the pill counts once nothing has passed for this long. */
const STILL = 180;

export type Choice = { key: string; words: string; can: boolean };
/** Where each choice begins, measured from the first, and how wide it is. */
type Places = { x: number[]; w: number[] };

/** Which choice is in the pill, and how far the next one is in (0 to 1). */
export const inPill = (at: number, x: number[]) => {
  'worklet';
  let i = 0;
  while (i < x.length - 1 && x[i + 1] <= at + 0.5) i += 1;
  const next = x[i + 1];
  const part = next === undefined ? 0 : Math.max(0, Math.min(1, (at - x[i]) / (next - x[i])));
  return { i, part };
};

/**
 * A row of words that slides under a pill, which stays at the left margin and is as wide as the words in
 * it: the choice. The words are drawn twice, on the page and in the pill, so they change colour right at
 * its edge. For a screen reader it's one control, to turn up and down.
 */
export function PillRow({
  label,
  choices,
  chosen,
  onChoose,
}: {
  label: string;
  choices: Choice[];
  chosen: number;
  onChoose: (i: number) => void;
}) {
  const { width } = useWindowDimensions();
  const bg = useCSSVariable('--color-background') as string;
  const row = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const [places, setPlaces] = useState<Places | null>(null);
  const found = useRef<{ x: number; w: number }[]>([]);
  const measure =
    (i: number) =>
    ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      found.current[i] = { x: layout.x, w: layout.width };
      const all = choices.map((_, n) => found.current[n]);
      if (!all.every(Boolean)) return;
      setPlaces({ x: all.map((p) => p.x - all[0].x), w: all.map((p) => p.w) });
    };

  const at = useSharedValue(0);
  const x = useSharedValue<number[]>([]);
  const w = useSharedValue<number[]>([]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      at.set(e.contentOffset.x);
    },
  });
  const pill = useAnimatedStyle(() => {
    const { i, part } = inPill(at.get(), x.get());
    const [from = 0, to = from] = [w.get()[i], w.get()[i + 1]];
    return { width: from + (to - from) * part };
  });
  // Its own words lie exactly over the row's (the pill's border is 1).
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: -at.get() - 1 }] }));

  /** Sent to a choice by a tap or from outside: what passes on the way isn't chosen. */
  const going = useRef<number | null>(null);
  const seen = useRef(chosen);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const passes = (i: number) => {
    if (i === seen.current) return;
    seen.current = i;
    clearTimeout(timer.current);
    if (going.current !== null) {
      if (going.current === i) going.current = null;
      return;
    }
    haptic('select');
    timer.current = setTimeout(() => onChoose(i), STILL);
  };
  useAnimatedReaction(
    () => {
      const { i, part } = inPill(at.get(), x.get());
      return x.get().length ? i + (part > 0.5 ? 1 : 0) : -1;
    },
    (i, was) => {
      if (i !== was && i >= 0) scheduleOnRN(passes, i);
    },
  );
  const goTo = (i: number, animated = true) => {
    if (!places || i === seen.current) return;
    going.current = i;
    row.current?.scrollTo({ x: places.x[i], animated });
  };

  // Placed as soon as it's measured; after that it slides there.
  const placed = useRef(false);
  useEffect(() => {
    if (!places) return;
    x.set(places.x);
    w.set(places.w);
    if (seen.current !== chosen || !placed.current) {
      going.current = seen.current === chosen ? null : chosen;
      if (!placed.current) at.set(places.x[chosen]);
      row.current?.scrollTo({ x: places.x[chosen], animated: placed.current });
    }
    placed.current = true;
  }, [places, chosen, at, x, w]);

  const step = (by: number) => {
    const to = Math.max(0, Math.min(choices.length - 1, chosen + by));
    if (to !== chosen) onChoose(to);
  };
  const { words: now, can } = choices[chosen];
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: can ? now : `${now}, can’t be ready by then` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        step(nativeEvent.actionName === 'increment' ? 1 : -1)
      }
      className="h-13 justify-center"
      style={{ opacity: places ? 1 : 0 }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="absolute inset-0">
        <Animated.ScrollView
          ref={row}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            going.current = null;
          }}
          snapToOffsets={places?.x}
          contentContainerStyle={{
            gap: GAP,
            paddingLeft: SIDE,
            // So the last one reaches the pill too.
            paddingRight: Math.max(0, width - SIDE - (places?.w[choices.length - 1] ?? 0)),
          }}>
          {choices.map((c, i) => (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              accessibilityLabel={c.words}
              onLayout={measure(i)}
              onPress={() => {
                haptic('select');
                goTo(i);
                clearTimeout(timer.current);
                onChoose(i);
              }}
              className="h-13 items-center justify-center"
              style={{ paddingHorizontal: PAD }}>
              {/* As wide as in the pill, where it's heavier. */}
              <Text variant="body-strong" className="tabular-nums opacity-0">
                {c.words}
              </Text>
              <View className="absolute inset-0 items-center justify-center">
                <Text tone="subtle" className={`tabular-nums ${c.can ? '' : 'opacity-50'}`}>
                  {c.words}
                </Text>
              </View>
            </Pressable>
          ))}
        </Animated.ScrollView>
        <LinearGradient
          pointerEvents="none"
          colors={[bg, bg, `${bg}00`]}
          locations={[0, 0.2, 1]}
          start={LEFT}
          end={RIGHT}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: SIDE }}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[`${bg}00`, bg]}
          start={LEFT}
          end={RIGHT}
          style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: width * 0.2 }}
        />
        <Animated.View
          pointerEvents="none"
          className="absolute top-2 h-9 overflow-hidden rounded-full border border-action-subtle bg-action"
          style={[{ left: SIDE }, pill]}>
          <Animated.View
            className="absolute -top-px left-0 h-9 flex-row items-center"
            style={[{ gap: GAP }, words]}>
            {choices.map((c) => (
              <Text
                key={c.key}
                variant="body-strong"
                tone="on-action"
                numberOfLines={1}
                className="shrink-0 tabular-nums"
                style={{ paddingHorizontal: PAD }}>
                {c.words}
              </Text>
            ))}
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}
const LEFT = { x: 0, y: 0 };
const RIGHT = { x: 1, y: 0 };
