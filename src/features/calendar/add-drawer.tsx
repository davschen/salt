import { useState } from 'react';
import {
  FlatList,
  LayoutAnimation,
  Pressable,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import {
  addDays,
  daysBetween,
  dayNumber,
  monthDay,
  shortDate,
  today,
  useMe,
  weekday,
  weekStart,
  type Meal,
} from '@/data';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { MEAL_LABEL } from '@/lib/meals';
import { Button, haptic, Segmented, Swap, Text, Thumb, useReducedMotion } from '@/ui';

import { onDay, usePlanned, type Planned } from './entries';

/** How many weeks ahead the drawer's strip reaches (half a year). */
const WEEKS = 26;
/** Side margin of the strip and gap between its cells. */
const SIDE = 12;
const GAP = 4;
/** Recipes a cell shows before "+n". */
const SHOWN = 3;

const MEAL_OPTIONS = (['breakfast', 'lunch', 'dinner'] as const).map((value) => ({
  value,
  label: MEAL_LABEL[value],
}));

/**
 * The add drawer's content: where the entry is (Anytime, or its meal and day), a meal choice,
 * and a week of days with what's already planned. Tap a day to plan it there, another day to
 * move it, the same day again to send it back to Anytime. Swipe for other weeks.
 */
export function AddDrawer({ entryId }: { entryId: string }) {
  const entry = useMe((m) => m.calendar.find((e) => e.id === entryId));
  const planEntry = useMe((m) => m.planEntry);
  const close = useCalendarFlow((f) => f.close);
  const planned = usePlanned();
  const still = useReducedMotion();
  const { width } = useWindowDimensions();
  const now = today();
  const thisWeek = weekStart(now);
  // The strip opens on the entry's week when it's planned ahead; else this week.
  const [first] = useState(() =>
    entry?.day && entry.day >= thisWeek
      ? Math.min(WEEKS - 1, Math.floor(daysBetween(thisWeek, entry.day) / 7))
      : 0,
  );
  const [week, setWeek] = useState(first);

  if (!entry) return null;

  const move = (change: { day?: string | null; meal?: Meal }) => {
    if (!still) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    planEntry(entry.id, change);
  };

  const cell = (width - SIDE * 2 - GAP * 6) / 7;
  const onScrolled = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setWeek(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <View className="pt-1">
      <View className="gap-1 px-5">
        {/* Where it is now; slides when it moves to another day (later days come from the right). */}
        <Swap
          value={entry.day ? daysBetween(now, entry.day) : -10_000}
          render={() => (
            <Text variant="heading" accessibilityLiveRegion="polite">
              {entry.day
                ? `${MEAL_LABEL[entry.meal]} · ${shortDate(entry.day)}`
                : 'Saved to Anytime'}
            </Text>
          )}
        />
        <Text tone="muted">
          {entry.day ? 'Tap the day again to move it to Anytime' : 'Tap a day to plan it'}
        </Text>
      </View>

      <View className="px-5 pt-4">
        <Segmented
          label="Meal"
          options={MEAL_OPTIONS}
          value={entry.meal}
          onChange={(meal) => move({ meal })}
        />
      </View>

      <View className="flex-row items-center justify-between px-5 pt-5 pb-2">
        <Text variant="label">{weekLabel(addDays(thisWeek, week * 7), thisWeek)}</Text>
        <Text variant="caption" tone="subtle">
          Swipe for more weeks
        </Text>
      </View>

      <FlatList
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        data={Array.from({ length: WEEKS }, (_, i) => addDays(thisWeek, i * 7))}
        keyExtractor={(d) => d}
        initialScrollIndex={first}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={onScrolled}
        renderItem={({ item: start }) => (
          <View className="flex-row" style={{ width, paddingHorizontal: SIDE, gap: GAP }}>
            {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((day) => (
              <DayCell
                key={day}
                day={day}
                width={cell}
                today={day === now}
                past={day < now}
                here={entry.day === day}
                entries={onDay(planned, day)}
                placing={entry.id}
                onPress={() => {
                  haptic('select');
                  move({ day: entry.day === day ? null : day });
                }}
              />
            ))}
          </View>
        )}
      />

      <View className="px-5 pt-5">
        <Button label="Done" size="lg" onPress={close} />
      </View>
    </View>
  );
}

/** "This week", "Next week", or "Jan 3 – 9". */
function weekLabel(start: string, thisWeek: string) {
  if (start === thisWeek) return 'This week';
  if (start === addDays(thisWeek, 7)) return 'Next week';
  const end = addDays(start, 6);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${monthDay(start)} – ${sameMonth ? dayNumber(end) : monthDay(end)}`;
}

/**
 * One day in the strip: weekday, date (today on the action fill), then covers of what's planned
 * that day in meal order. The day holding the entry is outlined; the entry's own cover is ringed.
 * Past days can't be chosen.
 */
function DayCell({
  day,
  width,
  today: isToday,
  past,
  here,
  entries,
  placing,
  onPress,
}: {
  day: string;
  width: number;
  today: boolean;
  past: boolean;
  here: boolean;
  entries: Planned[];
  placing: string;
  onPress: () => void;
}) {
  const extra = entries.length - SHOWN;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${shortDate(day)}${isToday ? ', today' : ''}${
        entries.length ? `, ${entries.length} planned` : ''
      }`}
      accessibilityState={{ selected: here, disabled: past }}
      disabled={past}
      onPress={onPress}
      style={{ width }}
      className={`min-h-44 items-center gap-1 rounded-md border px-1 pt-2 pb-1 ${
        here ? 'border-action bg-surface' : 'border-background-subtle bg-background'
      }`}>
      <Text variant="caption" tone="subtle" className="uppercase">
        {weekday(day).slice(0, 1)}
      </Text>
      <View
        className={`h-7 w-7 items-center justify-center rounded-full ${isToday ? 'bg-action' : ''}`}>
        <Text variant="label" tone={isToday ? 'on-action' : past ? 'subtle' : 'text'}>
          {dayNumber(day)}
        </Text>
      </View>
      <View className="w-full gap-1 pt-0.5">
        {entries.slice(0, SHOWN).map((e) => (
          <View
            key={e.id}
            className={`aspect-square w-full overflow-hidden rounded-sm ${
              e.id === placing
                ? 'border-2 border-action'
                : e.subscriber
                  ? 'border-2 border-subscriber'
                  : 'border border-surface-subtle'
            }`}>
            <Thumb poster={e.recipe.media.poster} hue={e.recipe.media.hue} />
          </View>
        ))}
        {extra > 0 ? (
          <Text variant="caption" tone="muted" className="text-center">
            +{extra}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
