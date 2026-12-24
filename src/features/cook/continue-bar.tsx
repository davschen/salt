import { ChevronRight, CookingPot } from 'lucide-react-native';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRecipe, type Recipe } from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { firstStep } from '@/lib/cook-plan';
import { barCook, useCookBar, type BarCook } from '@/lib/cook-bar';
import { keptPlace, useCookStore } from '@/lib/cooks';
import { aboveTabBar, COOK_BAR_HEIGHT } from '@/lib/layout';
import { useOpenCook } from '@/lib/open-cook';
import { useLayers } from '@/lib/recipe-layer';
import { clock, doneLine, hearTimers, left, timeLeft } from '@/lib/timers';
import { repeats } from '@/lib/timing';
import { Text, useReducedMotion } from '@/ui';

import { Ring, useNow, useTimerColors } from './timer-pill';

const TABS = ['/', '/calendar', '/profile'];

/**
 * "Step 3 of 7", "Pasta 4:10" or "Time to fold", floating above the tab bar on the main pages: one
 * tap back into the cook. Mounted once, at the root. The calendar's subscribe bar takes its place
 * while that shows.
 */
export function ContinueBar() {
  const cooks = useCookStore((s) => s.cooks);
  const playing = useLayers((s) => s.layers.length > 0);
  const onTabs = TABS.includes(usePathname()) && !playing;
  const locked = useCalendarFlow((s) => s.locked !== null);
  const now = useNow(onTabs && Object.keys(cooks).length > 0);
  const current = onTabs && !locked ? barCook(cooks, now) : null;
  return current ? <Loaded key={current.recipeId} {...current} now={now} /> : null;
}

function Loaded(props: BarCook & { now: number }) {
  const { data: recipe } = useRecipe(props.recipeId);
  if (!recipe) return null;
  // Its steps as they are now, if it was changed since.
  const cooks = { [props.recipeId]: keptPlace(props.cook, recipe) };
  const current = barCook(cooks, props.now);
  return current ? <Bar {...current} now={props.now} recipe={recipe} /> : null;
}

/** What to say: the timer or the scheduled step if there is one, else the step you're on. */
export function barLine({ cook, timer, reminder }: BarCook, recipe: Recipe, now: number) {
  const { chapters } = recipe;
  if (timer) {
    if (left(timer, now) > 0) return `${timer.label} ${timeLeft(timer, now)}`;
    const timing = chapters[timer.step]?.timing;
    return timing && timer.round + 1 < repeats(timing)
      ? `Time to ${timing.verb.toLowerCase()}`
      : doneLine(timer, chapters);
  }
  if (reminder) {
    const verb = chapters[reminder.step]?.timing?.verb.toLowerCase();
    return reminder.at > now || !verb
      ? `${reminder.title}, ${clock(reminder.at)}`
      : `Time to ${verb}`;
  }
  const first = firstStep(recipe);
  return `Step ${(cook.step ?? first) - first + 1} of ${chapters.length - first}`;
}

function Bar({ recipe, now, ...current }: BarCook & { recipe: Recipe; now: number }) {
  const { recipeId, cook, timer, reminder } = current;
  const insets = useSafeAreaInsets();
  const openCook = useOpenCook();
  const { fill, ink } = useTimerColors(timer ? left(timer, now) : Infinity, '--color-surface');
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    useCookBar.setState({ shown: true });
    return () => useCookBar.setState({ shown: false });
  }, [shown]);

  const line = barLine(current, recipe, now);
  return (
    <Animated.View
      pointerEvents="box-none"
      className="absolute inset-x-5"
      style={{
        bottom: aboveTabBar(insets.bottom),
        opacity: shown,
        transform: [
          {
            translateY: still ? 0 : shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
          },
        ],
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Continue cooking ${recipe.title}. ${line}`}
        onPress={() => {
          hearTimers();
          openCook(recipeId, timer?.step ?? reminder?.step ?? cook.step ?? 0);
        }}
        className="flex-row items-center gap-3 rounded-lg border border-surface-subtle pr-3 pl-3.5 shadow-float"
        style={{ height: COOK_BAR_HEIGHT, backgroundColor: fill }}>
        {timer ? (
          <Ring timer={timer} now={now} ink={ink} />
        ) : (
          <CookingPot size={24} color={ink} strokeWidth={1.75} />
        )}
        <View className="flex-1">
          <Text variant="label" className="tabular-nums" style={{ color: ink }}>
            {line}
          </Text>
          <Text variant="caption" numberOfLines={1} style={{ color: ink }}>
            {recipe.title}
          </Text>
        </View>
        <ChevronRight size={20} color={ink} strokeWidth={1.75} />
      </Pressable>
    </Animated.View>
  );
}
