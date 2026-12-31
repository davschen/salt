import { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import {
  addDays,
  addMonths,
  dayOf,
  daysBetween,
  dayNumber,
  monthStart,
  MEALS,
  monthTitle,
  today,
  useMe,
  weekday,
  weekStart,
} from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { MEAL_LABEL } from '@/lib/meals';
import { clock } from '@/lib/timers';
import { useTabBarClearance } from '@/lib/layout';
import { Button, Divider, haptic, Segmented, Text, Unroll, UnrollChevron, useUnroll } from '@/ui';

import { usePull } from '@/lib/pull';
import { onDay, prepOn, usePlanned, type Planned, type Prep } from '@/lib/planned';
import { PrepWords, useWordHeights, type Words } from './card-words';
import { EntryCard } from './entry-card';
import { groceries, WINDOW_DAYS, type Window } from './grocery';
import { GroceryHeader, GroceryLines } from './grocery-list';
import { MonthPager, type MonthPagerHandle } from './month-pager';

/** How far back and ahead the week view reaches, in days. */
const BEFORE = 60;
const AFTER = 365;
/** Months the month view swipes through either side of this one. */
const MONTHS_BEFORE = 12;
const MONTHS_AFTER = 24;
/** A month page's height: room above, weekday initials and six weeks of 52-high days. */
const MONTH_HEIGHT = 12 + 17 + 4 + 6 * 52;
/** Inside the panel: the week view's margin (its columns add 6 each side). */
const EDGE = 6;
/** The calendar panel's distance from the screen's edges, and its border. */
const PANEL_MARGIN = 12;
const PANEL_BORDER = 1;
/** Days the week view shows at once. */
const DAYS_SHOWN = 2.5;
/** How far the grocery lines fade out under the pinned header. */
const FADE = 24;
/** Each column's side padding (px-1.5). */
const GUTTER = 6;

type View_ = 'week' | 'month';
const VIEWS = [
  { value: 'week' as const, label: 'Week' },
  { value: 'month' as const, label: 'Month' },
];

/** Whole months from `a` to `b` (both month starts, "YYYY-MM-01"). */
const monthsBetween = (a: string, b: string) =>
  (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 +
  (Number(b.slice(5, 7)) - Number(a.slice(5, 7)));

/**
 * Calendar tab (replaces Saves): Week or Month tabs, a date header with Today, three days at a
 * time (swipe a day at a time) or the month (swipe month to month; tap a day to see its week),
 * the Anytime row, then the grocery list, whose header pins to the top as you scroll its lines.
 */
export function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { width } = useWindowDimensions();
  const { planned } = usePlanned();
  const pull = usePull([['recipes']]);
  const openDrawer = useCalendarFlow((f) => f.openDrawer);
  const later = useOverfull(true);
  const now = today();
  const first = addDays(now, -BEFORE);
  const firstMonth = addMonths(monthStart(now), -MONTHS_BEFORE);
  const [view, setView] = useState<View_>('week');
  const [month, setMonth] = useState(monthStart(now));
  // The week view's first column, kept so switching views comes back to it.
  const [start, setStart] = useState(now);
  const [window, setWindow] = useState<Window>('three');
  const [dragging, setDragging] = useState(false);
  const unrolls = useUnroll(false);
  // Where the grocery list's header sits in the page, and whether it's pinned to the top.
  const [groceryAt, setGroceryAt] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const page = useCSSVariable('--color-background') as string | undefined;
  const days = useRef<FlatList<string>>(null);
  const months = useRef<MonthPagerHandle>(null);
  // The panel's inside width, shared by three day columns.
  const inside = width - PANEL_MARGIN * 2 - PANEL_BORDER * 2;
  // Two and a half days show, so the next one peeks in to say the row swipes.
  const column = (inside - EDGE) / DAYS_SHOWN;
  // A card's width in a day's container: the column less its gutters and the container's border and padding.
  const inner = column - GUTTER * 2 - 2 - PAD * 2;

  const toToday = () => {
    setStart(now);
    setMonth(monthStart(now));
    if (view === 'week') days.current?.scrollToIndex({ index: BEFORE, animated: true });
    else months.current?.go(MONTHS_BEFORE);
  };

  const anytime = planned.filter((e) => !e.day);
  // Counted from the calendar itself, so the line is right before the recipes have loaded.
  const calendar = useMe((m) => m.calendar);
  const ahead = calendar.filter((e) => e.day && e.day >= now).length;
  const waiting = calendar.filter((e) => !e.day).length;
  const items = groceries(planned, now, WINDOW_DAYS[window]);
  const busy = busyDays(planned);
  const { measurer, heightOf } = useWordHeights(
    busy.flatMap(({ entries, prep }) => [
      ...entries.map((e) => wordsOf(e, inner).words),
      ...prep.map((p) => prepWords(p, inner)),
    ]),
  );
  const height = dayHeight(busy, heightOf, inner);
  const todayShown =
    view === 'week'
      ? daysBetween(start, now) >= 0 && daysBetween(start, now) < Math.floor(DAYS_SHOWN)
      : month === monthStart(now);

  return (
    <View className="flex-1 bg-background">
      {/* The page's header stays put; everything below scrolls under its line. */}
      <View style={{ paddingTop: insets.top + 68 }}>
        <View className="gap-1 px-5 pb-5">
          <Text variant="title">Calendar</Text>
          <Text tone="muted">
            {ahead ? `${ahead} planned` : 'Nothing planned yet'}
            {waiting ? ` · ${waiting} anytime` : ''}
          </Text>
        </View>
        <Divider />
      </View>
      <View className="flex-1">
        <ScrollView
          refreshControl={pull}
          scrollEnabled={!dragging}
          scrollEventThrottle={16}
          onScroll={(e) => {
            // Pinned under the page header once its own copy reaches it.
            const now = groceryAt !== null && e.nativeEvent.contentOffset.y >= groceryAt;
            if (now !== pinned) setPinned(now);
          }}
          contentContainerStyle={{ paddingBottom: insets.bottom + clearance }}>
          {/* Week / Month */}
          <View className="px-5 pt-5 pb-3">
            <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
          </View>

          {/* The calendar itself, on its own rounded panel: date header with Today, then the days */}
          <View
            style={{ marginHorizontal: PANEL_MARGIN }}
            className="overflow-hidden rounded-lg border border-surface-subtle bg-surface pb-3">
            <View className="flex-row items-center justify-between gap-3 px-4 pt-4 pb-3">
              <Text variant="heading" accessibilityRole="header">
                {monthTitle(view === 'week' ? start : month)}
              </Text>
              {/* Primary while today is out of sight; disabled when it's showing. */}
              <Button
                label="Today"
                variant="primary"
                size="sm"
                disabled={todayShown}
                onPressDisabled={() => undefined}
                onPress={toToday}
              />
            </View>

            {view === 'week' ? (
              <FlatList
                ref={days}
                extraData={planned}
                horizontal
                showsHorizontalScrollIndicator={false}
                data={Array.from({ length: BEFORE + AFTER }, (_, i) => addDays(first, i))}
                keyExtractor={(d) => d}
                initialScrollIndex={daysBetween(first, start)}
                getItemLayout={(_, i) => ({ length: column, offset: column * i, index: i })}
                snapToInterval={column}
                decelerationRate="fast"
                contentContainerStyle={{ paddingHorizontal: EDGE }}
                onMomentumScrollEnd={(e) =>
                  setStart(addDays(first, Math.round(e.nativeEvent.contentOffset.x / column)))
                }
                renderItem={({ item: day }) => (
                  <DayColumn
                    day={day}
                    width={column}
                    height={height}
                    today={day === now}
                    entries={onDay(planned, day)}
                    prep={prepOn(planned, day)}
                  />
                )}
              />
            ) : (
              // One page per month, swiped under your finger; only this month and its neighbours
              // draw their days.
              <MonthPager
                ref={months}
                height={MONTH_HEIGHT}
                initialPage={MONTHS_BEFORE + monthsBetween(monthStart(now), month)}
                onPage={(page) => setMonth(addMonths(firstMonth, page))}>
                {Array.from({ length: MONTHS_BEFORE + MONTHS_AFTER + 1 }, (_, i) => {
                  const m = addMonths(firstMonth, i);
                  const near = Math.abs(monthsBetween(month, m)) <= 1;
                  return (
                    <View key={m} collapsable={false}>
                      {near ? (
                        <Month
                          month={m}
                          planned={planned}
                          today={now}
                          onDay={(day) => {
                            haptic('select');
                            setStart(day);
                            setView('week');
                          }}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </MonthPager>
            )}
          </View>

          {/* 3: Anytime, set off by its own line */}
          <View className="pt-6">
            <View className="px-5">
              <Divider strength="subtle" />
            </View>
            <View className="pt-2">
              {/* Collapsed to start: a tap shows the recipes waiting for a day. */}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: unrolls.open }}
                accessibilityLabel={`Anytime, ${waiting}`}
                onPress={() => {
                  haptic('select');
                  unrolls.toggle();
                }}
                className="min-h-12 flex-row items-center gap-2 px-5">
                <Text variant="subheading">Anytime</Text>
                <Text tone="muted" className="flex-1">
                  {waiting}
                </Text>
                <UnrollChevron by={unrolls} />
              </Pressable>
              <Unroll by={unrolls}>
                <View className="pt-3">
                  {anytime.length ? (
                    <ScrollView
                      horizontal
                      {...later.scrolls}
                      showsHorizontalScrollIndicator={false}
                      contentContainerClassName="items-start gap-3 px-5">
                      {anytime.map((e) => (
                        <EntryCard
                          key={e.id}
                          entry={e}
                          width={120}
                          onPress={() => openDrawer(e.id)}
                        />
                      ))}
                    </ScrollView>
                  ) : (
                    <Text tone="muted" className="px-5">
                      Recipes you add without a day wait here. Tap one to give it a day.
                    </Text>
                  )}
                </View>
              </Unroll>
            </View>
          </View>

          {/* The grocery list: its header (copied, pinned, once scrolled to the top), its lines */}
          <View className="pt-6">
            <Divider />
          </View>
          <View onLayout={(e) => setGroceryAt(e.nativeEvent.layout.y)}>
            <GroceryHeader items={items} window={window} onWindow={setWindow} />
          </View>
          <GroceryLines items={items} window={window} onDragging={setDragging} />
        </ScrollView>

        {pinned ? (
          // Outside the scroll view, under the page header; the lines fade out beneath it instead
          // of being cut off.
          <View className="absolute inset-x-0 top-0">
            <GroceryHeader items={items} window={window} onWindow={setWindow} pinned />
            {page ? (
              <LinearGradient
                pointerEvents="none"
                colors={[page, `${page}00`]}
                style={{ position: 'absolute', left: 0, right: 0, bottom: -FADE, height: FADE }}
              />
            ) : null}
          </View>
        ) : null}
      </View>
      {measurer}
    </View>
  );
}

/** Inside a day's container: padding, the meal label above its cards, and the gaps between. */
const PAD = 6;
/** A meal section's label, with room above it (top padding) and below it. */
const LABEL_TOP = 6;
/** The day's weekday and date at the top of its container. */
const DAY_HEAD = 8 + 17 + 2 + 32 + 4;
const LABEL = LABEL_TOP + 16 + 4;
/** What scrolls fades out this far under the date. */
const HEAD_FADE = 20;
const CARD_GAP = 6;
const MEAL_GAP = 10;
/** A container grows to its day's recipes, up to this many cards tall; past that it scrolls. */
const MOST_CARDS = 1.75;

/** A day's recipes grouped by meal, in breakfast, lunch, dinner order. */
const byMeal = (entries: Planned[]) =>
  MEALS.map((meal) => ({ meal, entries: entries.filter((e) => e.meal === meal) })).filter(
    (g) => g.entries.length,
  );

/** A stack of parts, each with its label and its cards. */
const stacked = (parts: number[][]) =>
  parts.reduce(
    (h, cards) => h + LABEL + cards.reduce((a, b) => a + b) + (cards.length - 1) * CARD_GAP,
    0,
  ) +
  (parts.length - 1) * MEAL_GAP;

/**
 * The height every day's container shares: the tallest day's, between one card (so an empty day
 * still reads as a slot) and 1.75 cards (past that, a day scrolls inside its container).
 */
function dayHeight(days: Day[], heightOf: (words: Words) => number, inner: number) {
  const card = (e: Planned) => {
    const { border, words } = wordsOf(e, inner);
    // Its picture is square.
    return inner + heightOf(words) + border;
  };
  const tall = days.map(({ entries, prep }) => [
    ...(prep.length ? [prep.map((p) => heightOf(prepWords(p, inner)) + 2)] : []),
    ...byMeal(entries).map((g) => g.entries.map(card)),
  ]);
  const cards = days.flatMap(({ entries }) => entries.map(card));
  const one = cards.length ? Math.max(...cards) : inner + 34;
  const tallest = Math.max(0, ...tall.map((parts) => PAD * 2 + stacked(parts)));
  const least = PAD * 2 + LABEL + one;
  const most = PAD * 2 + LABEL + MOST_CARDS * one;
  return Math.min(most, Math.max(least, tallest));
}

type Day = { entries: Planned[]; prep: Prep[] };
/** Every day with something on it. */
const busyDays = (planned: Planned[]): Day[] =>
  [
    ...new Set(
      planned.flatMap((e) =>
        e.day ? [e.day, ...(e.plan?.moments ?? []).map((m) => dayOf(new Date(m.at)))] : [],
      ),
    ),
  ]
    .map((d) => ({ entries: onDay(planned, d), prep: prepOn(planned, d) }))
    .filter((d) => d.entries.length || d.prep.length);

/** What stands under a card's picture, inside its border (thicker on a subscriber recipe). */
const wordsOf = ({ recipe, subscriber, locked }: Planned, inner: number) => {
  const border = subscriber && !locked ? 4 : 2;
  return { border, words: { title: recipe.title, width: inner - border } };
};
const prepWords = ({ entry, at }: Prep, inner: number): Words => ({
  ...{ title: entry.recipe.title, width: inner - 2, at },
});

/** Over a day's cards: what they're for, in the middle of a thin line. */
const PartLabel = ({ children }: { children: string }) => (
  <View
    className="flex-row items-center gap-2"
    style={{ marginTop: LABEL_TOP, marginBottom: 4 - CARD_GAP }}>
    <View className="h-px flex-1 bg-secondary-subtle" />
    <Text variant="badge" tone="muted" numberOfLines={1}>
      {children}
    </Text>
    <View className="h-px flex-1 bg-secondary-subtle" />
  </View>
);

/** The colour one makes over another, see-through as it is (`part`): a gradient can't start from that. */
const mixed = (over: string, under: string, part: number) =>
  `#${[1, 3, 5]
    .map((i) => {
      const [a, b] = [over, under].map((c) => parseInt(c.slice(i, i + 2), 16));
      return Math.round(a * part + b * (1 - part))
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;

/** Whether what's in a list is more than fits: only then it takes the finger, else a drag there moves the page. */
function useOverfull(horizontal = false) {
  const [box, setBox] = useState(0);
  const [content, setContent] = useState(0);
  const over = box > 0 && content > box + 1;
  const scrolls = {
    scrollEnabled: over,
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setBox(horizontal ? layout.width : layout.height),
    onContentSizeChange: (w: number, h: number) => setContent(horizontal ? w : h),
  };
  return { over, scrolls };
}

/** One day of the week view: a container with its weekday and date, then its meals. */
function DayColumn({
  day,
  width,
  height,
  today: isToday,
  entries,
  prep,
}: {
  day: string;
  width: number;
  height: number;
  today: boolean;
  entries: Planned[];
  /** Work here for recipes on later days. */
  prep: Prep[];
}) {
  const groups = byMeal(entries);
  const { over: overfull, scrolls } = useOverfull();
  // Under the date what scrolls fades out, once it has scrolled at all.
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrolled.set(e.contentOffset.y);
  });
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [0, PAD + LABEL_TOP], [0, 1], 'clamp'),
  }));
  const [over, under] = useCSSVariable(['--color-secondary', '--color-surface']) as string[];
  const fill = mixed(over, under, 0.4);
  return (
    <View style={{ width }} className="px-1.5">
      <View
        style={{ height: height + DAY_HEAD }}
        className="overflow-hidden rounded-lg border border-secondary-subtle bg-secondary/40">
        {/* The day, centred at the top: weekday over the date (today on the action fill). */}
        <View style={{ height: DAY_HEAD }} className="items-center justify-end gap-0.5 pb-1">
          <Text variant="caption" tone={isToday ? 'text' : 'subtle'} className="uppercase">
            {isToday ? 'Today' : weekday(day)}
          </Text>
          <View
            className={`h-8 min-w-8 items-center justify-center rounded-full px-1.5 ${
              isToday ? 'bg-action' : ''
            }`}>
            <Text variant="body-strong" tone={isToday ? 'on-action' : 'text'}>
              {dayNumber(day)}
            </Text>
          </View>
        </View>
        {groups.length || prep.length ? (
          <View className="flex-1">
            <Animated.ScrollView
              nestedScrollEnabled
              {...scrolls}
              showsVerticalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              contentContainerStyle={{ padding: PAD, gap: MEAL_GAP }}>
              {prep.length ? (
                <View style={{ gap: CARD_GAP }}>
                  <PartLabel>Get ahead</PartLabel>
                  {prep.map((p) => (
                    <PrepCard key={`${p.entry.id}-${p.at}`} {...p} />
                  ))}
                </View>
              ) : null}
              {groups.map((g) => (
                <View key={g.meal} style={{ gap: CARD_GAP }}>
                  <PartLabel>{MEAL_LABEL[g.meal]}</PartLabel>
                  {g.entries.map((e) => (
                    <EntryCard key={e.id} entry={e} />
                  ))}
                </View>
              ))}
            </Animated.ScrollView>
            {overfull ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  { position: 'absolute', top: 0, left: 0, right: 0, height: HEAD_FADE },
                  fade,
                ]}>
                <LinearGradient colors={[fill, `${fill}00`]} style={{ flex: 1 }} />
              </Animated.View>
            ) : null}
          </View>
        ) : (
          <View className="flex-1 items-center justify-center px-2">
            <Text variant="caption" tone="subtle" className="text-center">
              Nothing planned
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** A later day's recipe, to start on this one: "Start Peking duck by 10:15 PM". Opens cook mode. */
function PrepCard({ entry, at }: Prep) {
  const { recipe } = entry;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Start ${recipe.title} by ${clock(at)}`}
      onPress={() => router.navigate(`/cook/${recipe.id}`)}
      className="rounded-md border border-surface-subtle bg-surface">
      <PrepWords title={recipe.title} at={at} />
    </Pressable>
  );
}

/**
 * One month: weekday initials, then its days (with the edges of the months either side), a dot
 * for each planned recipe (gold for subscriber recipes, three at most).
 */
function Month({
  month,
  planned,
  today: now,
  onDay: pick,
}: {
  month: string;
  planned: Planned[];
  today: string;
  onDay: (day: string) => void;
}) {
  const start = weekStart(month);
  const next = addMonths(month, 1);
  const weeks = Math.ceil(daysBetween(start, next) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  return (
    <View className="px-2 pt-3">
      <View className="flex-row">
        {cells.slice(0, 7).map((d) => (
          <Text key={d} variant="caption" tone="subtle" className="flex-1 text-center">
            {weekday(d).slice(0, 1)}
          </Text>
        ))}
      </View>
      <View className="flex-row flex-wrap pt-1">
        {cells.map((day) => {
          const here = onDay(planned, day);
          const out = day < month || day >= next;
          const isToday = day === now;
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${monthTitle(day).split(' ')[0]} ${dayNumber(day)}${
                here.length ? `, ${here.length} planned` : ''
              }`}
              onPress={() => pick(day)}
              className="h-13 items-center justify-center gap-1"
              style={{ width: `${100 / 7}%` }}>
              <View
                className={`h-7 w-7 items-center justify-center rounded-full ${
                  isToday ? 'bg-action' : ''
                }`}>
                <Text variant="label" tone={isToday ? 'on-action' : out ? 'subtle' : 'text'}>
                  {dayNumber(day)}
                </Text>
              </View>
              <View className="h-1.5 flex-row gap-0.5">
                {here.slice(0, 3).map((e) => (
                  <View
                    key={e.id}
                    className={`h-1.5 w-1.5 rounded-full ${
                      e.subscriber ? 'bg-subscriber' : 'bg-action-strong'
                    }`}
                  />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
