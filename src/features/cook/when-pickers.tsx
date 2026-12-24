import { useRef } from 'react';
import { Pressable, ScrollView } from 'react-native';

import { addDays, dateOf } from '@/data';
import { dayHeading } from '@/lib/cook-plan';
import { clock } from '@/lib/timers';
import { haptic, Text } from '@/ui';

import { quarters } from './time-parts';
import type { DayPickerProps, TimePickerProps } from './when-pickers-types';

/** Android and the web: the days it can be ready, as a list. */
export function DayPicker({ day, first, last, works, onDay }: DayPickerProps) {
  const days: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) if (works(d)) days.push(d);
  return (
    <Choices
      label="Day"
      chosen={days.indexOf(day)}
      choices={days.map((d) => dayHeading(dateOf(d).getTime()))}
      onChoose={(i) => onDay(days[i])}
    />
  );
}

/** The times that work, as a list. */
export function TimePicker({ label, at, first, last, onAt }: TimePickerProps) {
  const times = quarters(first, last);
  return (
    <Choices
      label={label}
      chosen={times.indexOf(at)}
      choices={times.map(clock)}
      onChoose={(i) => onAt(times[i])}
    />
  );
}

const ROW = 44;
const TALL = 5 * ROW;
function Choices({
  label,
  chosen,
  choices,
  onChoose,
}: {
  label: string;
  chosen: number;
  choices: string[];
  onChoose: (i: number) => void;
}) {
  const placed = useRef(false);
  return (
    <ScrollView
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      nestedScrollEnabled
      style={{ height: Math.min(TALL, choices.length * ROW), width: 200 }}
      // It opens with the one you have in the middle.
      ref={(list) => {
        if (!list || placed.current) return;
        placed.current = true;
        setTimeout(() => list.scrollTo({ y: (chosen - 2) * ROW, animated: false }), 0);
      }}>
      {choices.map((words, i) => (
        <Pressable
          key={words}
          accessibilityRole="radio"
          accessibilityLabel={words}
          accessibilityState={{ checked: i === chosen }}
          onPress={() => {
            haptic('select');
            onChoose(i);
          }}
          style={{ height: ROW }}
          className={`justify-center rounded-md px-4 ${i === chosen ? 'bg-secondary-strong' : ''}`}>
          <Text className="tabular-nums" tone={i === chosen ? 'text' : 'muted'}>
            {words}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
