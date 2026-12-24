import { ChevronLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addDays, dayOf, useMe, type Recipe } from '@/data';
import {
  dayAndTime,
  dayName,
  fromTo,
  planFor,
  startBy,
  stepNames,
  stretchesOf,
  type Stretch,
} from '@/lib/cook-plan';
import type { Cooking } from '@/lib/cooks';
import { mealAt, momentOn, readyOf } from '@/lib/meals';
import { clock } from '@/lib/timers';
import { duration } from '@/lib/timing';
import { Button, haptic, NativeIconButton, Text } from '@/ui';

import { HeadFade } from './head-fade';
import { PillRow } from './pill-row';

/** Ready times are on the half hour. */
const HALF = 30;
const HALF_MS = HALF * 60_000;
/** How many days ahead you can choose. */
const DAYS = 14;
const TIMES = Array.from({ length: (24 * 60) / HALF }, (_, i) => i * HALF);
/** Over the back button, and its height, as in the steps. */
const ABOVE = 8;
const BACK = Platform.OS === 'ios' ? 46 : 44;

const minutesOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();
const onHalf = (at: number) => Math.ceil(at / HALF_MS) * HALF_MS;

/**
 * When it should be ready: a day and a time that slide into their pills, and the plan for it as a
 * timeline. Days and times it can't be ready by are fainter; standing on one offers the earliest that
 * works, in the timeline's place.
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

  return (
    <View className="flex-1 bg-background">
      {/* The page goes under the back button, up to the top of the screen. */}
      <ScrollView
        alwaysBounceVertical={false}
        contentContainerStyle={{ paddingTop: insets.top + ABOVE + BACK, paddingBottom: 24 }}>
        {/* On the View: a serif Text keeps its own padding (`serifStyle`). */}
        <View className="px-5 pt-6">
          {/* Two even lines. */}
          <Text variant="title">{'When should\nit be ready?'}</Text>
        </View>
        <View className="pt-3">
          <PillRow
            label="Day"
            chosen={days.indexOf(day)}
            choices={days.map((d, i) => ({
              ...{ key: d, can: daysThatWork[i] },
              words: d === today ? 'Today' : dayName(momentOn(d, 0)),
            }))}
            onChoose={(i) => setReady(momentOn(days[i], time))}
          />
          <Line />
          <PillRow
            label="Time"
            chosen={time / HALF}
            choices={TIMES.map((t, i) => ({
              ...{ key: String(t), can: timesThatWork[i] },
              words: clock(momentOn(day, t)),
            }))}
            onChoose={(i) => setReady(momentOn(day, TIMES[i]))}
          />
        </View>
        <View className="pt-4 pb-6">
          <Line />
        </View>
        {plan ? (
          <Timeline
            start={startBy(plan)}
            ready={ready}
            now={now}
            stretches={stretchesOf(recipe, plan)}
          />
        ) : offer ? (
          <View className="gap-3 px-5">
            <Text>{`It can’t be ready by then. The earliest is ${dayAndTime(offer, now)}.`}</Text>
            <Button
              size="sm"
              variant="secondary"
              className="self-start"
              label={`Use ${dayAndTime(offer, now)}`}
              onPress={() => {
                haptic('select');
                setReady(offer);
              }}
            />
          </View>
        ) : null}
      </ScrollView>
      <HeadFade />
      <View className="absolute left-5" style={{ top: insets.top + ABOVE }}>
        <NativeIconButton
          symbol="chevron.left"
          icon={ChevronLeft}
          label="Back"
          dark
          onPress={onClose}
        />
      </View>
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

/** Between the parts of the page, 20 in at both sides. */
const Line = () => <View className="mx-5 h-px bg-background-subtle" />;

/**
 * The plan from start to table: when to start by, each stretch of cooking from when to when, and the rests
 * between them (owner, 2026-12-24). A day is only said when it's another than the line before.
 */
function Timeline({
  start,
  ready,
  now,
  stretches,
}: {
  start: number | undefined;
  ready: number;
  now: number;
  stretches: Stretch[];
}) {
  return (
    <View className="px-5">
      {start ? (
        <View className="flex-row gap-4 pb-2.5">
          <End />
          <Text variant="body-strong" className="flex-1 tabular-nums">
            {start <= now ? 'Start now' : `Start by ${dayAndTime(start, now)}`}
          </Text>
        </View>
      ) : null}
      {stretches.map(({ from, to, steps, again, about, overnight }, i) => {
        const long = duration((to - from) / 1000);
        return steps ? (
          <View key={i} accessible accessibilityRole="text" className="flex-row gap-4">
            <View className="w-3.5 items-center py-0.75">
              <View className="w-1.5 flex-1 rounded-full bg-action" />
            </View>
            <View className="flex-1">
              <Text variant="body-strong">{`Cook ${about ? 'about ' : ''}${long}`}</Text>
              <Text tone="muted" className="tabular-nums">
                {fromTo(from, to, stretches[i - 1]?.from ?? start ?? now)}
              </Text>
              <Text variant="caption" tone="subtle" className="pt-0.5">
                {[stepNames(steps), again].filter(Boolean).join(', ')}
              </Text>
            </View>
          </View>
        ) : (
          <View key={i} accessible accessibilityRole="text" className="flex-row gap-4">
            <View className="w-3.5 items-center py-0.5">
              <View className="flex-1 gap-1.25 overflow-hidden">
                {DOTS.map((n) => (
                  <View key={n} className="h-0.5 w-0.5 bg-background-strong" />
                ))}
              </View>
            </View>
            <Text tone="muted" className="flex-1 py-3.25">
              {`Rest ${overnight ? 'overnight' : long}`}
            </Text>
          </View>
        );
      })}
      <View className="flex-row gap-4 pt-2.5">
        <End />
        <Text variant="body-strong" className="flex-1 tabular-nums">
          {`Serve at ${dayAndTime(ready, stretches.at(-1)?.from ?? ready)}`}
        </Text>
      </View>
    </View>
  );
}
/** As many as fit show: enough for the largest text. */
const DOTS = Array.from({ length: 7 }, (_, i) => i);

/** Where the rail begins and ends. */
const End = () => (
  <View className="w-3.5 items-center pt-1.75">
    <View className="h-2 w-2 rounded-full bg-action" />
  </View>
);
