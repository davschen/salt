import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addDays, dayNumber, dayOf, shortDate, useMe, weekday, type Recipe } from '@/data';
import { dayAndTime, planFor, startBy, timesOf } from '@/lib/cook-plan';
import type { Cooking } from '@/lib/cooks';
import { mealAt, momentOn, readyOf } from '@/lib/meals';
import { clock } from '@/lib/timers';
import { duration } from '@/lib/timing';
import { Button, haptic, NativeIconButton, Text } from '@/ui';

/** Ready times are on the half hour. */
const HALF = 30;
const HALF_MS = HALF * 60_000;
/** How many days ahead you can choose. */
const DAYS = 14;
const TIMES = Array.from({ length: (24 * 60) / HALF }, (_, i) => i * HALF);
/** A chip (w-14), the gap between two (gap-2) and the row's side (px-5), in points. */
const [CHIP, GAP, SIDE] = [56, 8, 20];

const minutesOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();
const onHalf = (at: number) => Math.ceil(at / HALF_MS) * HALF_MS;

/**
 * When it should be ready: a day and a time, and what that means: when to start, and how much of it is
 * cooking and how much is waiting (owner, 2026-12-24: no clock time for every step). Days and times it
 * can't be ready by are dimmed; choosing one offers the earliest that works.
 */
export function ScheduleView({
  recipe,
  cooking,
  now,
  onAgree,
  onClose,
}: {
  recipe: Recipe;
  cooking: Cooking | undefined;
  now: number;
  onAgree: (readyAt: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const today = dayOf(new Date(now));
  const calendar = useMe((m) => m.calendar);
  const worksAt = (at: number) =>
    planFor(recipe, cooking, now, { ready: at, exact: true }) !== null;
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i));
  /** The first half hour from `at` on that it can be ready by. */
  const earliest = (at: number) => {
    const first = onHalf(planFor(recipe, cooking, now, { ready: at })?.ready ?? at);
    for (let to = first; to < first + 48 * HALF_MS; to += HALF_MS) if (worksAt(to)) return to;
    return first;
  };
  const [ready, setReady] = useState(() => {
    if (cooking?.readyAt && cooking.readyAt > now) return onHalf(cooking.readyAt);
    // The next time it's on your calendar, else the first dinner it can make.
    const planned = calendar
      .flatMap((e) => (e.recipeId === recipe.id ? [readyOf(e) ?? 0] : []))
      .sort((x, y) => x - y)
      .find((at) => at > now);
    if (planned) return onHalf(planned);
    return days.map((d) => mealAt(d, 'dinner')).find(worksAt) ?? earliest(now);
  });

  const day = dayOf(new Date(ready));
  const time = minutesOf(ready);
  // Sixty or so plans: only when something they're made from changes.
  const [daysThatWork, timesThatWork] = useMemo(
    () => [
      days.map((d) => worksAt(momentOn(d, time))),
      TIMES.map((t) => worksAt(momentOn(day, t))),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recipe, cooking, now, day, time],
  );
  const plan = planFor(recipe, cooking, now, { ready, exact: true });
  const offer = plan ? null : earliest(ready);
  const start = plan && startBy(plan);
  const { cooking: work, resting } = timesOf(recipe.chapters);
  const choose = (at: number) => {
    haptic('select');
    setReady(at);
  };

  /** Where a row has to be scrolled to for this chip to be in its middle. */
  const middle = (i: number) => Math.max(0, SIDE + i * (CHIP + GAP) - (width - CHIP) / 2);
  const dayRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const timeRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const [dayAt, timeAt] = [middle(days.indexOf(day)), middle(time / HALF)];
  const [first] = useState({ dayAt, timeAt });
  const opened = useRef(false);
  useEffect(() => {
    dayRow.current?.scrollTo({ x: dayAt, animated: opened.current });
    timeRow.current?.scrollTo({ x: timeAt, animated: opened.current });
    opened.current = true;
  }, [dayAt, timeAt]);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 8 }}>
      <View className="px-5">
        <NativeIconButton
          symbol="chevron.left"
          icon={ChevronLeft}
          label="Back"
          dark
          onPress={onClose}
        />
      </View>
      {/* It all fits; only the largest text sizes scroll. */}
      <ScrollView alwaysBounceVertical={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <Text variant="title" className="px-5 pt-6 pb-4">
          When should it be ready?
        </Text>
        <ScrollView
          ref={dayRow}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: first.dayAt, y: 0 }}
          contentContainerClassName="gap-2 px-5">
          {days.map((d, i) => (
            <Chip
              key={d}
              name={shortDate(d)}
              small={d === today ? 'Today' : weekday(d)}
              big={String(dayNumber(d))}
              on={d === day}
              can={daysThatWork[i]}
              onPress={() => choose(momentOn(d, time))}
            />
          ))}
        </ScrollView>
        <ScrollView
          ref={timeRow}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: first.timeAt, y: 0 }}
          contentContainerClassName="gap-2 px-5 pt-2">
          {TIMES.map((t, i) => {
            const at = momentOn(day, t);
            const [hours, half] = clock(at).split(' ');
            return (
              <Chip
                key={t}
                name={clock(at)}
                small={half}
                big={hours}
                on={t === time}
                can={timesThatWork[i]}
                onPress={() => choose(at)}
              />
            );
          })}
        </ScrollView>

        {offer ? (
          <View className="gap-3 px-5 pt-8">
            <Text>{`It can’t be ready by then. The earliest is ${dayAndTime(offer, now)}.`}</Text>
            <Button
              size="sm"
              variant="secondary"
              className="self-start"
              label={`Use ${dayAndTime(offer, now)}`}
              onPress={() => choose(offer)}
            />
          </View>
        ) : (
          <View className="gap-5 px-5 pt-8">
            {start ? (
              <Fact name="Start by" big>
                {start <= now ? 'Now' : dayAndTime(start, now)}
              </Fact>
            ) : null}
            <View className="flex-row">
              {work ? <Fact name="Cooking">{duration(work)}</Fact> : null}
              {resting ? (
                <Fact name="Resting" beside={work > 0}>
                  {duration(resting)}
                </Fact>
              ) : null}
            </View>
          </View>
        )}
      </ScrollView>
      <View
        className="border-t border-background-subtle px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}>
        <Button
          size="lg"
          label="Set schedule"
          haptic="success"
          disabled={!plan}
          onPressDisabled={() => haptic('warning')}
          onPress={() => onAgree(ready)}
        />
      </View>
    </View>
  );
}

/** A day or a time to choose: dimmed when it can't be ready by then. */
function Chip({
  name,
  small,
  big,
  on,
  can,
  onPress,
}: {
  name: string;
  small: string;
  big: string;
  on: boolean;
  can: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${can ? '' : ', can’t be ready by then'}`}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className={`h-16 w-14 items-center justify-center rounded-md border ${
        on ? 'border-action-subtle bg-action' : 'border-surface-subtle bg-surface'
      }`}>
      <Text variant="caption" tone={on ? 'on-action' : 'subtle'}>
        {small}
      </Text>
      <Text
        variant="body-strong"
        tone={on ? 'on-action' : can ? 'text' : 'subtle'}
        className="tabular-nums">
        {big}
      </Text>
    </Pressable>
  );
}

/** One number over what it is, as in Earnings. */
function Fact({
  name,
  big = false,
  beside = false,
  children,
}: {
  name: string;
  big?: boolean;
  /** Next to another one: a thin line between them. */
  beside?: boolean;
  children: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${name}, ${children}`}
      className={`gap-1 ${big ? '' : 'flex-1'} ${beside ? 'border-l border-background-subtle pl-4' : ''}`}>
      <Text variant={big ? 'heading' : 'stat'} className="tabular-nums">
        {children}
      </Text>
      <Text variant="caption" tone="subtle">
        {name}
      </Text>
    </View>
  );
}
