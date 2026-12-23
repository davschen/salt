import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View, type LayoutRectangle } from 'react-native';

import { ChevronsUpDown } from 'lucide-react-native';

import { haptic } from '../haptics';
import { useReducedMotion } from '../reduced-motion';
import { Icon } from './icon';
import { Text } from './text';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/** A menu's choice while it's closed: a value and an icon, in the same two columns as a settings row. */
export function Chosen({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <Text tone="subtle">{label}</Text>
      <View className="w-5 items-center">
        <Icon icon={ChevronsUpDown} size={20} />
      </View>
    </View>
  );
}

/**
 * A segmented control (design system registry): a pill track whose chosen-option pill slides to
 * the option you tap. Used on every platform (the owner prefers it to iOS's own); only
 * `look="menu"` on iOS swaps in the system's pop-up button (`segmented.ios.tsx`).
 */
export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
  label,
  look = 'segmented',
}: SegmentedProps<T>) {
  // In a list row (`menu`), the options size to their words instead of sharing the width.
  const fit = look === 'menu';
  const still = useReducedMotion();
  // Where each option sits in the track, once laid out.
  const [boxes, setBoxes] = useState<Record<string, LayoutRectangle>>({});
  const [x] = useState(() => new Animated.Value(0));
  const [w] = useState(() => new Animated.Value(0));
  const target = boxes[value];
  const chosen = options.find((o) => o.value === value) ?? options[0];
  const placed = Boolean(target);
  // Whether the pill has been put in place once (after that, it slides).
  const shown = useRef(false);

  useEffect(() => {
    if (!target) return;
    // The first placement (and reduced motion) is instant; after that the pill slides.
    if (!shown.current || still) {
      x.setValue(target.x);
      w.setValue(target.width);
      shown.current = true;
      return;
    }
    const slide = Animated.parallel([
      Animated.spring(x, { toValue: target.x, useNativeDriver: false, speed: 18, bounciness: 4 }),
      Animated.spring(w, {
        toValue: target.width,
        useNativeDriver: false,
        speed: 18,
        bounciness: 4,
      }),
    ]);
    slide.start();
    return () => slide.stop();
  }, [target, still, x, w]);

  if (fit)
    // Android and the web have no system pop-up here: the value and a chevron; a tap moves to
    // the next choice.
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${chosen.label}`}
        onPress={() => {
          haptic('select');
          const at = options.indexOf(chosen);
          onChange(options[(at + 1) % options.length].value);
        }}
        className="min-h-11 justify-center">
        <Chosen label={chosen.label} />
      </Pressable>
    );

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      // Light: a white (surface) track with the chosen option a step darker (secondary). Dark: a
      // secondary track with the chosen option a step darker (background).
      className="flex-row gap-1 rounded-full border border-surface-subtle bg-surface p-1 dark:border-secondary-subtle dark:bg-secondary">
      {placed ? (
        <Animated.View
          pointerEvents="none"
          className="absolute top-1 bottom-1 rounded-full bg-secondary dark:bg-background"
          style={{ left: x, width: w }}
        />
      ) : null}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            onLayout={(e) => {
              const box = e.nativeEvent.layout;
              setBoxes((b) => ({ ...b, [o.value]: box }));
            }}
            onPress={() => {
              if (on) return;
              haptic('select');
              onChange(o.value);
            }}
            className={`h-10 items-center justify-center rounded-full ${fit ? 'px-4' : 'flex-1'} ${
              // Until the track is measured, the chosen option shows its pill in place.
              on && !placed ? 'bg-secondary dark:bg-background' : ''
            }`}>
            <Text variant={on ? 'body-strong' : 'body'} tone={on ? 'text' : 'muted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
