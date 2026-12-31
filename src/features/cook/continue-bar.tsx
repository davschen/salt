import { ChevronRight, CookingPot } from 'lucide-react-native';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Gone, useRecipe, type Recipe } from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { firstStep, nextQuarter, planFor, startedNow } from '@/lib/cook-plan';
import { barCook, type BarCook } from '@/lib/cook-bar';
import { forgetCook, keptPlace, useCookStore } from '@/lib/cooks';
import { aboveTabBar, COOK_BAR_HEIGHT, setBar, useOnTabs } from '@/lib/layout';
import { useCookFrom, useOpenCook } from '@/lib/open-cook';
import { clock, doneLine, hearTimers, left, timeLeft, untilWhen } from '@/lib/timers';
import { openMissed, useStarts } from '@/lib/starts';
import { waitOf } from '@/lib/stretches';
import { comesBack, cooks, repeats } from '@/lib/timing';
import { CalendarPageGlyph, Floating, Text, useFloatShadow, useReducedMotion } from '@/ui';

import { Ring, useNow, useTimerColors } from './timer-pill';

const IOS = Platform.OS === 'ios';

type BarItem = BarCook & { recipe: Recipe; now: number };

/** What the bar has to say now, while it's `here`. */
export function useBarItem(here: boolean): BarItem | null {
  const cooks = useCookStore((s) => s.cooks);
  const ended = useCookStore((s) => s.ended);
  const starts = useStarts((s) => s.starts);
  // Something planned only has to come up in its last hour.
  const begun = Object.keys(cooks).length > 0;
  const now = useNow(here && (begun || starts.length > 0), begun ? 250 : 30_000);
  const found = here ? barCook(cooks, now, starts, ended) : null;
  const { data, error } = useRecipe(found?.recipeId ?? '');
  // Deleted or taken down since: nothing to go on with.
  const gone = error instanceof Gone ? found?.recipeId : undefined;
  useEffect(() => {
    if (!gone) return;
    forgetCook(gone);
    useStarts.setState((s) => ({ starts: s.starts.filter((x) => x.recipeId !== gone) }));
  }, [gone]);
  const recipe = gone ? undefined : data;
  // Its steps as they are now, if it was changed since.
  const current =
    found && recipe
      ? barCook(
          { [found.recipeId]: keptPlace(found.cook, recipe) },
          now,
          starts.filter((s) => s.recipeId === found.recipeId),
          ended,
        )
      : null;
  return current && recipe ? { ...current, recipe, now } : null;
}

/**
 * "Step 3 of 7", "Pasta 4:10" or "Time to fold", floating above the tab bar on the main pages: one
 * tap back into the cook, which grows out of it (`cook-flight.tsx`). A start you missed opens the calendar's
 * drawer instead. Mounted once, at the root. The calendar's subscribe bar takes its place while that shows.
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

const MIN = 60_000;
/** From a quarter of an hour before it, a planned start is something to do now. */
const ALMOST = 15 * MIN;
const isUrgent = ({ reminder, missed }: BarCook, now: number) =>
  Boolean(reminder && !missed && reminder.at - now <= ALMOST);

/** Something planned: when to start, that you're late, or that you missed it (owner, 2026-12-25). */
export function startLines(
  { at, readyAt, missed }: { at: number; readyAt?: number; missed?: boolean },
  recipe: Recipe,
  now: number,
): [string, string] {
  if (missed) return ['You missed the start', `Pick a new time for ${recipe.title}`];
  if (at - now > ALMOST) return [`Start by ${clock(at)}`, recipe.title];
  if (at > now) return [`Start in ${Math.ceil((at - now) / MIN)} min`, recipe.title];
  const late = readyAt === undefined ? null : startedNow(recipe, { readyAt }, now);
  return late && late.is !== 'on time'
    ? ['Running late', `Start now, ready by ${clock(nextQuarter(late.ready))}`]
    : ['Time to start', recipe.title];
}

/** The same, worked out once a minute. */
function useStartLines(
  reminder: BarItem['reminder'],
  missed: boolean | undefined,
  recipe: Recipe,
  now: number,
) {
  const minute = Math.floor(now / MIN) * MIN;
  const { at, readyAt } = reminder ?? {};
  return useMemo(
    () => (at === undefined ? null : startLines({ at, readyAt, missed }, recipe, minute)),
    [at, readyAt, missed, recipe, minute],
  );
}

/** What to say of a cook: the timer if there is one, else the step you're on. */
export function barLine({ cook, timer }: BarCook, recipe: Recipe, now: number) {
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
  const first = firstStep(recipe);
  return `Step ${(cook.step ?? first) - first + 1} of ${chapters.length - first}`;
}

/** Its colours: a timer's as that runs out, the same as one that's nearly out when it's time to start, else a surface's. */
export const useBarColors = (item: BarItem | null) =>
  useTimerColors(
    item?.timer ? left(item.timer, item.now) : item && isUrgent(item, item.now) ? 1 : Infinity,
    '--color-surface',
  );

/** The icon and the words of the bar, as high as it is. */
export function BarFace(item: BarItem) {
  const { recipe, now, cook, timer, reminder, missed } = item;
  const { ink } = useBarColors(item);
  // What it's for, in the schedule's words. Its end stands still, so once a minute is enough.
  const minute = Math.floor(now / 60_000) * 60_000;
  const then = useMemo(
    () =>
      timer && timer.paused === undefined && timer.endsAt > minute
        ? waitOf(recipe, planFor(recipe, cook, minute), cook, minute, timer.step)?.then
        : undefined,
    [recipe, cook, timer, minute],
  );
  const start = useStartLines(reminder, missed, recipe, now);
  const line = start?.[0] ?? barLine(item, recipe, now);
  return (
    <View
      className="flex-row items-center gap-3 pr-3.25 pl-3.75"
      style={{ height: COOK_BAR_HEIGHT }}>
      {timer ? (
        <Ring timer={timer} now={now} ink={ink} />
      ) : missed ? (
        <CalendarPageGlyph size={24} color={ink} strokeWidth={1.75} />
      ) : (
        <CookingPot size={24} color={ink} strokeWidth={1.75} />
      )}
      <View className="flex-1">
        <Text variant="label" className="tabular-nums" style={{ color: ink }}>
          {line}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: ink }}>
          {then ?? start?.[1] ?? recipe.title}
        </Text>
      </View>
      <ChevronRight size={20} color={ink} strokeWidth={1.75} />
    </View>
  );
}

/** Its fill turning into another, over the new one: the old one fades out in 300 ms. */
function Turning({ to }: { to: string }) {
  const still = useReducedMotion();
  const [was, setWas] = useState({ from: to, to });
  const [old] = useState(() => new Animated.Value(0));
  if (was.to !== to) setWas({ from: was.to, to });
  useEffect(() => {
    if (was.from === was.to || still) return;
    old.setValue(1);
    Animated.timing(old, { toValue: 0, duration: 300, useNativeDriver: true }).start();
  }, [was, old, still]);
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute inset-0 rounded-lg"
      style={{ backgroundColor: was.from, opacity: old }}
    />
  );
}

function Bar(item: BarItem) {
  const { recipe, now, ...current } = item;
  const { recipeId, cook, timer, reminder } = current;
  const start = useStartLines(reminder, item.missed, recipe, now);
  const { fill } = useBarColors(item);
  const shadow = useFloatShadow();
  const openCook = useOpenCook();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        start
          ? start.join('. ')
          : `Continue cooking ${recipe.title}. ${barLine(current, recipe, now)}`
      }
      onPress={() => {
        hearTimers();
        if (item.missed && openMissed(recipeId)) return;
        openCook(recipeId, reminder ? null : (timer?.step ?? cook.step ?? 0), 'bar');
      }}
      className="rounded-lg"
      style={[{ backgroundColor: fill }, shadow]}>
      {reminder ? <Turning to={fill} /> : null}
      <View
        pointerEvents="none"
        className="absolute inset-0 rounded-lg border border-surface-subtle"
      />
      <BarFace {...item} />
    </Pressable>
  );
}
