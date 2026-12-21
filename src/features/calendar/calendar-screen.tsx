import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addDays,
  addMonths,
  daysBetween,
  dayNumber,
  monthStart,
  monthTitle,
  today,
  useMe,
  weekday,
  weekStart,
} from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { Button, Divider, haptic, IconButton, Segmented, Text } from '@/ui';

import { onDay, usePlanned, type Planned } from './entries';
import { EntryCard } from './entry-card';
import { GroceryList } from './grocery-list';

/** How far back and ahead the week view reaches, in days. */
const BEFORE = 60;
const AFTER = 365;
/** Page margin of the week view (its columns add 6 each side, for 20 to the cards). */
const EDGE = 14;

type View_ = 'week' | 'month';
const VIEWS = [
  { value: 'week' as const, label: 'Week' },
  { value: 'month' as const, label: 'Month' },
];

/**
 * Calendar tab (replaces Saves): Week (three days at a time, swipe a day at a time) or Month
 * (a dot per planned recipe; tap a day to see its week), Today, the Anytime row, then the
 * grocery list for what's planned.
 */
export function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const planned = usePlanned();
  const openDrawer = useCalendarFlow((f) => f.openDrawer);
  const now = today();
  const first = addDays(now, -BEFORE);
  const [view, setView] = useState<View_>('week');
  const [month, setMonth] = useState(monthStart(now));
  // The week view's first column, kept so switching views comes back to it.
  const [start, setStart] = useState(now);
  const days = useRef<FlatList<string>>(null);
  const column = (width - EDGE * 2) / 3;

  const goTo = (day: string, animated = true) => {
    setStart(day);
    days.current?.scrollToIndex({ index: daysBetween(first, day), animated });
  };
  const toToday = () => {
    setMonth(monthStart(now));
    if (view === 'week') goTo(now);
    else setStart(now);
  };

  const anytime = planned.filter((e) => !e.day);
  // Counted from the calendar itself, so the line is right before the recipes have loaded.
  const calendar = useMe((m) => m.calendar);
  const ahead = calendar.filter((e) => e.day && e.day >= now).length;
  const waiting = calendar.filter((e) => !e.day).length;

  return (
    <View className="flex-1 bg-background">
      <View className="gap-1 px-5 pb-4" style={{ paddingTop: insets.top + 68 }}>
        <Text variant="title">Calendar</Text>
        <Text tone="muted">
          {ahead ? `${ahead} planned` : 'Nothing planned yet'}
          {waiting ? ` · ${waiting} anytime` : ''}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}>
        <View className="flex-row items-center gap-3 px-5 pb-4">
          <View className="flex-1">
            <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
          </View>
          <Button label="Today" variant="secondary" size="sm" onPress={toToday} />
        </View>

        {view === 'week' ? (
          <FlatList
            ref={days}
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
                today={day === now}
                entries={onDay(planned, day)}
              />
            )}
          />
        ) : (
          <Month
            month={month}
            planned={planned}
            today={now}
            onMonth={(n) => setMonth(addMonths(month, n))}
            onDay={(day) => {
              haptic('select');
              setStart(day);
              setView('week');
            }}
          />
        )}

        <View className="gap-3 pt-6">
          <View className="flex-row items-baseline gap-2 px-5">
            <Text variant="subheading">Anytime</Text>
            <Text tone="muted">{waiting}</Text>
          </View>
          {anytime.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-3 px-5">
              {anytime.map((e) => (
                <EntryCard key={e.id} entry={e} width={120} onPress={() => openDrawer(e.id)} />
              ))}
            </ScrollView>
          ) : (
            <Text tone="muted" className="px-5">
              Recipes you add without a day wait here. Tap one to give it a day.
            </Text>
          )}
        </View>

        <View className="pt-6">
          <Divider />
        </View>
        <GroceryList planned={planned} />
      </ScrollView>
    </View>
  );
}

/** One day of the week view: its date and weekday, then its recipes in meal order. */
function DayColumn({
  day,
  width,
  today: isToday,
  entries,
}: {
  day: string;
  width: number;
  today: boolean;
  entries: Planned[];
}) {
  return (
    <View style={{ width }} className="gap-2 px-1.5">
      <View className="h-8 flex-row items-center gap-1.5">
        <View
          className={`h-8 min-w-8 items-center justify-center rounded-full px-1.5 ${
            isToday ? 'bg-action' : ''
          }`}>
          <Text variant="body-strong" tone={isToday ? 'on-action' : 'text'}>
            {dayNumber(day)}
          </Text>
        </View>
        <Text variant="caption" tone={isToday ? 'text' : 'subtle'} className="uppercase">
          {isToday ? 'Today' : weekday(day)}
        </Text>
      </View>
      {entries.length ? (
        entries.map((e) => <EntryCard key={e.id} entry={e} />)
      ) : (
        <View className="h-24 items-center justify-center rounded-md border border-dashed border-background-strong px-2">
          <Text variant="caption" tone="subtle" className="text-center">
            Nothing planned
          </Text>
        </View>
      )}
    </View>
  );
}

/**
 * The month view: weekday initials, then the month's days (with the edges of the months either
 * side), a dot for each planned recipe (gold for subscriber recipes, three at most).
 */
function Month({
  month,
  planned,
  today: now,
  onMonth,
  onDay: pick,
}: {
  month: string;
  planned: Planned[];
  today: string;
  onMonth: (n: number) => void;
  onDay: (day: string) => void;
}) {
  const start = weekStart(month);
  const next = addMonths(month, 1);
  const weeks = Math.ceil(daysBetween(start, next) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  return (
    <View className="px-3.5">
      <View className="flex-row items-center justify-between pb-2 pl-1.5">
        <Text variant="body-strong">{monthTitle(month)}</Text>
        <View className="flex-row">
          <IconButton icon={ChevronLeft} label="Previous month" onPress={() => onMonth(-1)} />
          <IconButton icon={ChevronRight} label="Next month" onPress={() => onMonth(1)} />
        </View>
      </View>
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
