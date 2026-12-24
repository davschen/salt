import { ChevronRight, CookingPot } from 'lucide-react-native';
import { Link, usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRecipe, type Recipe } from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { firstStep, planFor } from '@/lib/cook-plan';
import { barCook, type BarCook } from '@/lib/cook-bar';
import { keptPlace, useCookStore } from '@/lib/cooks';
import { aboveTabBar, COOK_BAR_HEIGHT, setBar, useOnTabs } from '@/lib/layout';
import { aimCook, useOpenCook } from '@/lib/open-cook';
import { clock, doneLine, hearTimers, left, timeLeft, untilWhen } from '@/lib/timers';
import { useStarts } from '@/lib/starts';
import { waitOf } from '@/lib/stretches';
import { comesBack, cooks, repeats } from '@/lib/timing';
import { Floating, Text, useFloatShadow } from '@/ui';

import { Ring, useNow, useTimerColors } from './timer-pill';

/**
 * "Step 3 of 7", "Pasta 4:10" or "Time to fold", floating above the tab bar on the main pages: one
 * tap back into the cook, which grows out of it (iOS). Mounted once, at the root. The calendar's
 * subscribe bar takes its place while that shows.
 */
export function ContinueBar() {
  const insets = useSafeAreaInsets();
  const cooks = useCookStore((s) => s.cooks);
  const starts = useStarts((s) => s.starts);
  const tabs = useOnTabs();
  // Under cook mode it's as it was, so that closing goes back into it.
  const cooking = usePathname().startsWith('/cook/');
  const [under, setUnder] = useState(tabs);
  if (!cooking && under !== tabs) setUnder(tabs);
  const here = cooking ? under : tabs;
  const locked = useCalendarFlow((s) => s.locked !== null);
  // Something planned only has to come up in its last hour.
  const begun = Object.keys(cooks).length > 0;
  const now = useNow(here && (begun || starts.length > 0), begun ? 250 : 30_000);
  const found = here && !locked ? barCook(cooks, now, starts) : null;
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
  const shown = Boolean(current);
  useEffect(() => {
    setBar('cook', shown ? COOK_BAR_HEIGHT : 0);
  }, [shown]);
  return (
    <Floating
      item={current && recipe ? { ...current, recipe, now } : null}
      id={current && current.recipeId}
      bottom={aboveTabBar(insets.bottom)}>
      {(item) => <Bar {...item} />}
    </Floating>
  );
}

/** iOS's own zoom: cook mode grows out of the bar, and goes back into it, also dragged down. */
const ZOOMS = Platform.OS === 'ios';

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

function Bar({ recipe, now, ...current }: BarCook & { recipe: Recipe; now: number }) {
  const { recipeId, cook, timer, reminder } = current;
  const { fill, ink } = useTimerColors(timer ? left(timer, now) : Infinity, '--color-surface');
  const shadow = useFloatShadow();
  const openCook = useOpenCook();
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
  const step = timer?.step ?? reminder?.step ?? cook.step ?? 0;
  const bar = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue cooking ${recipe.title}. ${line}`}
      onPress={
        ZOOMS
          ? undefined
          : () => {
              hearTimers();
              openCook(recipeId, step);
            }
      }
      className="flex-row items-center gap-3 rounded-lg pr-3.25 pl-3.75"
      // One plain style: `Link` passes it down, and can't pass a list.
      style={{ height: COOK_BAR_HEIGHT, backgroundColor: fill, ...shadow }}>
      {/* Its border isn't its own: iOS zooms into this view with the corners of its layer, and React Native
          leaves those square on a view that has a border. */}
      <View
        pointerEvents="none"
        className="absolute inset-0 rounded-lg border border-surface-subtle"
      />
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
    </Pressable>
  );
  if (!ZOOMS) return bar;
  return (
    <Link
      href={`/cook/${recipeId}`}
      asChild
      onPress={(e) => {
        hearTimers();
        if (!aimCook(recipeId, step)) e.preventDefault();
      }}>
      {/* What it holds can't have a border: see `Bar`. */}
      <Link.AppleZoom>{bar}</Link.AppleZoom>
    </Link>
  );
}
