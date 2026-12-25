import { ChevronRight, CookingPot } from 'lucide-react-native';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRecipe, type Recipe } from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { firstStep, planFor } from '@/lib/cook-plan';
import { barCook, type BarCook } from '@/lib/cook-bar';
import { keptPlace, useCookStore } from '@/lib/cooks';
import { aboveTabBar, COOK_BAR_HEIGHT, setBar, useOnTabs } from '@/lib/layout';
import { useCookFrom, useOpenCook } from '@/lib/open-cook';
import { clock, doneLine, hearTimers, left, timeLeft, untilWhen } from '@/lib/timers';
import { useStarts } from '@/lib/starts';
import { waitOf } from '@/lib/stretches';
import { comesBack, cooks, repeats } from '@/lib/timing';
import { Floating, Text, useFloatShadow } from '@/ui';

import { Ring, useNow, useTimerColors } from './timer-pill';

const IOS = Platform.OS === 'ios';

type BarItem = BarCook & { recipe: Recipe; now: number };

/** What the bar has to say now, while it's `here`. */
export function useBarItem(here: boolean): BarItem | null {
  const cooks = useCookStore((s) => s.cooks);
  const starts = useStarts((s) => s.starts);
  // Something planned only has to come up in its last hour.
  const begun = Object.keys(cooks).length > 0;
  const now = useNow(here && (begun || starts.length > 0), begun ? 250 : 30_000);
  const found = here ? barCook(cooks, now, starts) : null;
  const { data: recipe } = useRecipe(found?.recipeId ?? '');
  // Its steps as they are now, if it was changed since.
  const current =
    found && recipe
      ? barCook(
          { [found.recipeId]: keptPlace(found.cook, recipe) },
          now,
          starts.filter((s) => s.recipeId === found.recipeId),
        )
      : null;
  return current && recipe ? { ...current, recipe, now } : null;
}

/**
 * "Step 3 of 7", "Pasta 4:10" or "Time to fold", floating above the tab bar on the main pages: one
 * tap back into the cook, which grows out of it (`cook-flight.tsx`). Mounted once, at the root. The calendar's
 * subscribe bar takes its place while that shows.
 */
export function ContinueBar() {
  const insets = useSafeAreaInsets();
  const tabs = useOnTabs();
  // Under cook mode it's as it was, so that closing goes back into it.
  const cooking = usePathname().startsWith('/cook/');
  const [under, setUnder] = useState(tabs);
  if (!cooking && under !== tabs) setUnder(tabs);
  const here = cooking ? under : tabs;
  const locked = useCalendarFlow((s) => s.locked !== null);
  const item = useBarItem(here && !locked);
  const drawn = useCookFrom((s) => s.up);
  const shown = item !== null;
  useEffect(() => {
    setBar('cook', shown ? COOK_BAR_HEIGHT : 0);
  }, [shown]);
  const bar = (
    <Floating item={item} id={item && item.recipeId} bottom={aboveTabBar(insets.bottom)}>
      {(item) => <Bar {...item} />}
    </Floating>
  );
  if (IOS) return bar;
  // Elsewhere than on an iPhone this lies over cook mode, which draws the bar itself as it comes and goes.
  return (
    <View
      pointerEvents={drawn ? 'none' : 'box-none'}
      aria-hidden={drawn}
      className={`absolute inset-0 ${drawn ? 'opacity-0' : ''}`}>
      {bar}
    </View>
  );
}

/** What to say: the timer or the scheduled step if there is one, else the step you're on. */
export function barLine({ cook, timer, reminder }: BarCook, recipe: Recipe, now: number) {
  const { chapters } = recipe;
  if (timer) {
    if (left(timer, now) > 0) {
      const does = chapters[timer.step] && cooks(chapters[timer.step]);
      const verb = does ? chapters[timer.step].timing!.verb : 'Rest';
      return timer.paused === undefined && left(timer, now) >= 3_600_000
        ? `${verb} until ${untilWhen(timer.endsAt, now)}`
        : `${verb} ${timeLeft(timer, now)}`;
    }
    const timing = chapters[timer.step]?.timing;
    return timing && comesBack(timing) && timer.round + 1 < repeats(timing)
      ? `Time to ${timing.verb.toLowerCase()}`
      : doneLine(timer, chapters, firstStep(recipe));
  }
  if (reminder) return reminder.at > now ? `Start by ${clock(reminder.at)}` : reminder.title;
  const first = firstStep(recipe);
  return `Step ${(cook.step ?? first) - first + 1} of ${chapters.length - first}`;
}

/** Its colours: a timer's as that runs out, else a surface's. */
export const useBarColors = (item: BarItem | null) =>
  useTimerColors(item?.timer ? left(item.timer, item.now) : Infinity, '--color-surface');

/** The icon and the words of the bar, as high as it is. */
export function BarFace({ recipe, now, ...current }: BarItem) {
  const { cook, timer } = current;
  const { ink } = useBarColors({ recipe, now, ...current });
  const line = barLine(current, recipe, now);
  // What it's for, in the schedule's words. Its end stands still, so once a minute is enough.
  const minute = Math.floor(now / 60_000) * 60_000;
  const then = useMemo(
    () =>
      timer && timer.paused === undefined && timer.endsAt > minute
        ? waitOf(recipe, planFor(recipe, cook, minute), cook, minute, timer.step)?.then
        : undefined,
    [recipe, cook, timer, minute],
  );
  return (
    <View
      className="flex-row items-center gap-3 pr-3.25 pl-3.75"
      style={{ height: COOK_BAR_HEIGHT }}>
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
          {then ?? recipe.title}
        </Text>
      </View>
      <ChevronRight size={20} color={ink} strokeWidth={1.75} />
    </View>
  );
}

function Bar(item: BarItem) {
  const { recipe, now, ...current } = item;
  const { recipeId, cook, timer, reminder } = current;
  const { fill } = useBarColors(item);
  const shadow = useFloatShadow();
  const openCook = useOpenCook();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue cooking ${recipe.title}. ${barLine(current, recipe, now)}`}
      onPress={() => {
        hearTimers();
        openCook(recipeId, timer?.step ?? reminder?.step ?? cook.step ?? 0, 'bar');
      }}
      className="rounded-lg"
      style={[{ backgroundColor: fill }, shadow]}>
      <View
        pointerEvents="none"
        className="absolute inset-0 rounded-lg border border-surface-subtle"
      />
      <BarFace {...item} />
    </Pressable>
  );
}
