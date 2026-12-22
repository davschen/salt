import { ChevronLeft, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addDays,
  dayNumber,
  dayOf,
  MEALS,
  shortDate,
  useMe,
  weekday,
  type Meal,
  type Recipe,
} from '@/data';
import { dayAndTime, momentName, planFor } from '@/lib/cook-plan';
import type { Cooking } from '@/lib/cooks';
import { MEAL_LABEL, mealAt, momentOn } from '@/lib/meals';
import { momentId, type Moment } from '@/lib/schedule';
import { clock } from '@/lib/timers';
import { Button, Divider, haptic, IconButton, NativeIconButton, Segmented, Text } from '@/ui';

const STEP = 15;
/** How many days ahead you can choose. */
const DAYS = 14;
const MEAL_OPTIONS = MEALS.map((value) => ({ value, label: MEAL_LABEL[value] }));

const minutesOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();

/**
 * When it should be ready, and every moment that takes: pick a day and time, tap a moment to move
 * it, then agree. Days it can't be ready by are dimmed; choosing one offers the earliest that works.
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
  onAgree: (readyAt: number, pins: Record<string, number>) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const today = dayOf(new Date(now));
  const calendar = useMe((m) => m.calendar);
  const worksAt = (at: number) =>
    planFor(recipe, cooking, now, { ready: at, pins: {}, exact: true }) !== null;
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i));
  const [ready, setReady] = useState(() => {
    if (cooking?.readyAt && cooking.readyAt > now) return cooking.readyAt;
    // The next time it's on your calendar, else the first dinner it can make.
    const planned = calendar
      .flatMap((e) => (e.recipeId === recipe.id && e.day ? [mealAt(e.day, e.meal)] : []))
      .sort((x, y) => x - y)
      .find((at) => at > now);
    return (
      planned ??
      days.map((d) => mealAt(d, 'dinner')).find(worksAt) ??
      planFor(recipe, cooking, now, { ready: now })?.ready ??
      now
    );
  });
  const [pins, setPins] = useState<Record<string, number>>(cooking?.pins ?? {});
  const [moving, setMoving] = useState<string | null>(null);

  const day = dayOf(new Date(ready));
  const time = minutesOf(ready);
  const plan = planFor(recipe, cooking, now, { ready, pins });
  const works = plan?.ready === ready;
  const choose = (at: number) => {
    haptic('select');
    setReady(at);
    // Moments moved for another time mean nothing now.
    setPins({});
    setMoving(null);
  };
  // The meal nearest the time chosen.
  const meal = MEALS.reduce((best, m) =>
    Math.abs(mealAt(day, m) - ready) < Math.abs(mealAt(day, best) - ready) ? m : best,
  );

  const moved = (m: Moment, by: number) => ({ ...pins, [momentId(m)]: m.at + by * 60_000 });
  const canMove = (m: Moment, by: number) =>
    planFor(recipe, cooking, now, { ready, pins: moved(m, by), exact: true }) !== null;

  const groups = new Map<string, Moment[]>();
  for (const m of plan?.moments ?? []) {
    // A step nobody timed has no moment of its own.
    if (!recipe.chapters[m.step].timing) continue;
    const d = dayOf(new Date(m.at));
    groups.set(d, [...(groups.get(d) ?? []), m]);
  }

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
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Text variant="title" className="px-5 pt-4 pb-4">
          When should it be ready?
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 px-5">
          {days.map((d) => {
            const at = momentOn(d, time);
            const on = d === day;
            const can = worksAt(at);
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${shortDate(d)}${can ? '' : ', can’t be ready by then'}`}
                accessibilityState={{ selected: on }}
                onPress={() => choose(at)}
                className={`h-16 w-14 items-center justify-center rounded-md border ${
                  on ? 'border-action-subtle bg-action' : 'border-surface-subtle bg-surface'
                }`}>
                <Text variant="caption" tone={on ? 'on-action' : 'subtle'}>
                  {d === today ? 'Today' : weekday(d)}
                </Text>
                <Text variant="body-strong" tone={on ? 'on-action' : can ? 'text' : 'subtle'}>
                  {dayNumber(d)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View className="px-5 pt-4">
          <Segmented<Meal>
            label="Meal"
            options={MEAL_OPTIONS}
            value={meal}
            onChange={(m) => choose(mealAt(day, m))}
          />
        </View>
        <View className="flex-row items-center gap-3 px-5 py-3">
          <Text className="flex-1">Ready at</Text>
          <Nudge
            what="Ready"
            time={clock(ready)}
            onMove={(by) => choose(ready + by * 60_000)}
            can={(by) => dayOf(new Date(ready + by * 60_000)) === day}
          />
        </View>

        {works ? (
          [...groups].map(([d, moments]) => (
            <View key={d}>
              <Divider />
              <Text variant="label" tone="muted" className="px-5 pt-4 pb-1">
                {d === today ? 'Today' : shortDate(d)}
              </Text>
              {moments.map((m) => {
                const id = momentId(m);
                const name = momentName(recipe, m);
                return moving === id ? (
                  <View
                    key={id}
                    className="min-h-12 flex-row items-center gap-3 bg-secondary px-5 py-1.5">
                    <Text className="flex-1">{name}</Text>
                    <Nudge
                      what={name}
                      time={clock(m.at)}
                      onMove={(by) => setPins(moved(m, by))}
                      can={(by) => canMove(m, by)}
                    />
                  </View>
                ) : (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`${name}, ${clock(m.at)}`}
                    accessibilityHint="Moves it"
                    onPress={() => {
                      haptic('select');
                      setMoving(id);
                    }}
                    className="min-h-12 flex-row items-center gap-3 px-5">
                    <Text className="flex-1">{name}</Text>
                    <Text tone="muted" className="tabular-nums">
                      {clock(m.at)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        ) : plan ? (
          <View className="gap-3 px-5 pt-3">
            <Text>
              {`It can’t be ready by then. The earliest is ${dayAndTime(plan.ready, now)}.`}
            </Text>
            <Button
              size="sm"
              variant="secondary"
              className="self-start"
              label={`Use ${dayAndTime(plan.ready, now)}`}
              onPress={() => choose(plan.ready)}
            />
          </View>
        ) : null}
      </ScrollView>
      <View
        className="border-t border-background-subtle px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}>
        <Button
          size="lg"
          label="Set schedule"
          haptic="success"
          disabled={!works}
          onPressDisabled={() => haptic('warning')}
          onPress={() => onAgree(ready, pins)}
        />
      </View>
    </View>
  );
}

/** A time with a quarter of an hour either way. */
function Nudge({
  what,
  time,
  can,
  onMove,
}: {
  what: string;
  time: string;
  can: (by: number) => boolean;
  onMove: (by: number) => void;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <IconButton
        icon={Minus}
        label={`${what} 15 minutes earlier`}
        variant="secondary"
        iconSize={16}
        disabled={!can(-STEP)}
        onPress={() => onMove(-STEP)}
      />
      <Text variant="body-strong" className="w-20 text-center tabular-nums">
        {time}
      </Text>
      <IconButton
        icon={Plus}
        label={`${what} 15 minutes later`}
        variant="secondary"
        iconSize={16}
        disabled={!can(STEP)}
        onPress={() => onMove(STEP)}
      />
    </View>
  );
}
