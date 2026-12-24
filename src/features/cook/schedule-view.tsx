import { ChevronDown, ChevronLeft } from 'lucide-react-native';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { addDays, dayOf, useMe, type Recipe } from '@/data';
import { dayHeading, planFor, readyOn, sameDay } from '@/lib/cook-plan';
import type { Cooking } from '@/lib/cooks';
import { mealAt, momentOn, readyOf } from '@/lib/meals';
import type { Begins } from '@/lib/schedule';
import { stretchesOf } from '@/lib/stretches';
import { clock } from '@/lib/timers';
import { Button, haptic, NativeIconButton, Text, useFloatShadow } from '@/ui';

import { HeadFade } from './head-fade';
import { inside } from './time-parts';
import { DayPicker, TimePicker } from './when-pickers';

/** How far ahead it can be ready. */
const DAYS = 62;
/** Over the back button, and its height, as in the steps. */
const ABOVE = 8;
const BACK = Platform.OS === 'ios' ? 46 : 44;
/** iOS sets the title's capitals this much higher in their line than the web (measured on the simulator). */
const HIGH = Platform.OS === 'ios' ? 6 : 0;

const minutesOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();

/**
 * When it should be ready, and the plan for it. The day and the time are the title: tap one for the
 * phone's own picker, which floats under them and has only what works, so there's always a plan. What's
 * before a long rest can start at another time (Edit start time).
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
  onAgree: (readyAt: number, begins: Begins | undefined) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const today = dayOf(new Date(now));
  const calendar = useMe((m) => m.calendar);
  // Two months of plans: only when something they're made from changes.
  const limits = useMemo(() => {
    const on = readyOn(recipe, cooking, now, DAYS);
    return Array.from({ length: DAYS }, (_, i) => addDays(today, i)).flatMap((day) => {
      const times = on(day);
      return times ? [{ day, ...times }] : [];
    });
  }, [recipe, cooking, now, today]);
  /** The nearest that works: on that day, else on the next one it can be ready. */
  const fit = (at: number) => {
    const day = dayOf(new Date(at));
    const there = limits.find((l) => l.day >= day) ?? limits.at(-1);
    return there ? inside(momentOn(there.day, minutesOf(at)), there.first, there.last) : at;
  };
  const [chosen, setReady] = useState(() => {
    if (cooking?.readyAt && cooking.readyAt > now) return cooking.readyAt;
    // The next time it's on your calendar, else the first dinner it can make.
    const planned = calendar
      .flatMap((e) => (e.recipeId === recipe.id ? [readyOf(e) ?? 0] : []))
      .sort((x, y) => x - y)
      .find((at) => at > now);
    if (planned) return planned;
    const dinner = limits
      .map((l) => ({ ...l, at: mealAt(l.day, 'dinner') }))
      .find((l) => l.at >= l.first && l.at <= l.last);
    return dinner?.at ?? limits[0]?.first ?? now;
  });
  const [begins, setBegins] = useState(cooking?.begins);
  // Time goes on while you look: what worked when you opened it may not any more.
  const ready = fit(chosen);
  const day = dayOf(new Date(ready));
  const times = limits.find((l) => l.day === day);
  const plan = planFor(recipe, cooking, now, { ready, begins });
  const stretches = plan ? stretchesOf(recipe, plan) : [];

  /** Which picker is open: one at a time, and a tap beside it closes it. */
  const [open, setOpen] = useState<'day' | 'time' | number | null>(null);
  const toggle = (which: 'day' | 'time' | number) => {
    haptic('select');
    setOpen(open === which ? null : which);
  };

  return (
    <View className="flex-1 bg-background">
      {/* The page goes under the back button, up to the top of the screen. */}
      <ScrollView
        alwaysBounceVertical={false}
        contentContainerStyle={{
          ...{ flexGrow: 1, paddingTop: insets.top + ABOVE + BACK },
          // Room for a picker that opens low on the page.
          paddingBottom: typeof open === 'number' ? 200 : 24,
        }}>
        {open === null ? null : (
          <Pressable
            accessibilityLabel="Close the picker"
            accessibilityRole="button"
            onPress={() => setOpen(null)}
            className="absolute inset-0 z-1"
          />
        )}
        <View
          pointerEvents="box-none"
          className={`px-5 pt-6 ${typeof open === 'string' ? 'z-2' : ''}`}>
          <Text variant="label" tone="muted">
            When should it be ready?
          </Text>
          <View className="items-start" style={{ paddingTop: 6 + HIGH }}>
            <Answer
              name="Day"
              says={dayHeading(ready, now)}
              open={open === 'day'}
              onPress={() => toggle('day')}
            />
            <Answer
              name="Time"
              says={clock(ready)}
              open={open === 'time'}
              onPress={() => toggle('time')}
            />
          </View>
          {open === 'day' && limits.length ? (
            <Panel side="left" gap={8 + 2 * HIGH}>
              <DayPicker
                day={day}
                first={limits[0].day}
                last={limits[limits.length - 1].day}
                works={(d) => limits.some((l) => l.day === d)}
                onDay={(d) => setReady(fit(momentOn(d, minutesOf(ready))))}
              />
            </Panel>
          ) : open === 'time' && times ? (
            <Panel side="left" gap={8 + 2 * HIGH}>
              <TimePicker
                label="Ready at"
                at={ready}
                first={times.first}
                last={times.last}
                onAt={setReady}
              />
            </Panel>
          ) : null}
        </View>
        <View className="mx-5 mt-5 mb-6 h-px bg-background-subtle" />
        <Plan
          ready={plan?.ready ?? ready}
          now={now}
          stretches={stretches}
          open={typeof open === 'number' ? open : null}
          onEdit={toggle}
          onClose={() => setOpen(null)}
          onStart={(step, at) => setBegins({ ...begins, [step]: minutesOf(at) })}
        />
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
          onPress={() => onAgree(ready, begins)}
        />
      </View>
    </View>
  );
}

/** One line of the title: the day, or the time. */
function Answer({
  name,
  says,
  open,
  onPress,
}: {
  name: string;
  says: string;
  open: boolean;
  onPress: () => void;
}) {
  const color = useCSSVariable('--color-text') as string;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${says}`}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-2">
      <Text variant="title" numberOfLines={1} className="tabular-nums">
        {says}
      </Text>
      {/* On the middle of the capitals, which sit high in their line. */}
      <View
        style={{ transform: [{ translateY: -2 - HIGH }, { rotate: open ? '180deg' : '0deg' }] }}>
        <ChevronDown size={24} strokeWidth={2} color={color} />
      </View>
    </Pressable>
  );
}

/** What a picker floats on, under what it changes. */
function Panel({
  side,
  gap = 8,
  children,
}: {
  side: 'left' | 'right';
  gap?: number;
  children: ReactNode;
}) {
  const shadow = useFloatShadow();
  return (
    <View
      className={`absolute top-full z-2 rounded-xl border border-surface-strong bg-secondary p-2 ${
        side === 'left' ? 'left-5' : 'right-0'
      }`}
      style={[shadow, { marginTop: gap }]}>
      {children}
    </View>
  );
}

/**
 * The plan as you'd tell it: what to do and when to start it, and the rests between. With more than one day
 * each has its name over its own part, and a rest that goes into another stands between the two.
 */
function Plan({
  ready,
  now,
  stretches,
  open,
  onEdit,
  onClose,
  onStart,
}: {
  ready: number;
  now: number;
  stretches: ReturnType<typeof stretchesOf>;
  /** The part whose start is being changed, by its first step. */
  open: number | null;
  onEdit: (step: number) => void;
  onClose: () => void;
  onStart: (step: number, at: number) => void;
}) {
  const days = stretches.some((s) => !sameDay(s.start, ready));
  /** The day a line is under, when that's another than the one before it. */
  const heading = (at: number, before: number | undefined) =>
    days && (before === undefined || !sameDay(at, before)) ? dayHeading(at, now) : null;
  return (
    <View className={`px-5 ${open === null ? '' : 'z-2'}`}>
      {/* Tapping the plan beside its picker closes it too: this part lies over the page's own way to. */}
      {open === null ? null : (
        <Pressable
          accessible={false}
          onPress={onClose}
          testID="beside"
          className="absolute inset-0 z-1"
        />
      )}
      {stretches.map(({ steps, words, start, between, part: moves }, i) => {
        // With one time to start there's nothing to choose.
        const part = moves && moves.choices.length > 1 ? moves : undefined;
        // The last line that was under a day: a rest between two is under neither.
        const last = stretches.slice(0, i).findLast((s) => !s.between);
        if (between)
          return (
            <View
              key={i}
              accessible
              accessibilityRole="text"
              className="my-5 border-y border-background-subtle pt-2.5 pb-3 pl-7.5">
              <Text tone="muted">{words}</Text>
            </View>
          );
        return (
          <Fragment key={i}>
            <DayName>{heading(start, last?.start)}</DayName>
            {steps ? (
              <View
                pointerEvents="box-none"
                className={`flex-row gap-4 ${part && open === part.step ? 'z-2' : ''}`}>
                <View className="w-3.5 items-center py-0.75">
                  <View className="w-1.5 flex-1 rounded-full bg-action" />
                </View>
                <View
                  accessible
                  accessibilityRole="text"
                  pointerEvents="none"
                  className={`flex-1 ${part ? 'pr-2' : ''}`}>
                  <Text variant="body-strong">{words}</Text>
                  <Text tone="muted" className="tabular-nums">
                    {start <= now ? 'Start now' : `Start at ${clock(start)}`}
                  </Text>
                </View>
                {part ? (
                  <View className="justify-center">
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Edit start time"
                      onPress={() => onEdit(part.step)}
                    />
                  </View>
                ) : null}
                {part && open === part.step ? (
                  <Panel side="right">
                    <TimePicker
                      label="Start at"
                      at={part.at}
                      first={Math.min(...part.choices)}
                      last={Math.max(...part.choices)}
                      onAt={(at) => onStart(part.step, at)}
                    />
                  </Panel>
                ) : null}
              </View>
            ) : (
              <View accessible accessibilityRole="text" className="flex-row gap-4">
                <View className="w-3.5 items-center py-0.5">
                  <View className="flex-1 gap-1.25 overflow-hidden">
                    {DOTS.map((n) => (
                      <View key={n} className="h-0.5 w-0.5 bg-background-strong" />
                    ))}
                  </View>
                </View>
                <Text tone="muted" className="flex-1 py-3.25">
                  {words}
                </Text>
              </View>
            )}
          </Fragment>
        );
      })}
      <DayName>{heading(ready, stretches.findLast((s) => !s.between)?.start)}</DayName>
      <View className="flex-row gap-4 pt-2.5">
        <View className="w-3.5 items-center pt-1.75">
          <View className="h-2 w-2 rounded-full bg-action" />
        </View>
        <Text variant="body-strong" className="flex-1 tabular-nums">
          {`Ready at ${clock(ready)}`}
        </Text>
      </View>
    </View>
  );
}
/** As many as fit show: enough for the largest text. */
const DOTS = Array.from({ length: 7 }, (_, i) => i);

const DayName = ({ children }: { children: string | null }) =>
  children ? (
    <Text variant="label" tone="muted" accessibilityRole="header" className="pb-3">
      {children}
    </Text>
  ) : null;
