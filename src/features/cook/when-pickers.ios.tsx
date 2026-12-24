import { DatePicker, Host, HStack, Picker, Text } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  clipped,
  datePickerStyle,
  foregroundStyle,
  frame,
  pickerStyle,
  tag,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { useEffect, useState } from 'react';
import { useCSSVariable } from 'uniwind';

import { dateOf, dayOf } from '@/data';
import { haptic } from '@/ui';

import { inside, partsOf, timeOf, type Parts } from './time-parts';
import type { DayPickerProps, TimePickerProps } from './when-pickers-types';

/** The phone's own calendar, in our action colour. */
export function DayPicker({ day, first, last, onDay }: DayPickerProps) {
  const action = useCSSVariable('--color-action') as string;
  return (
    <Host ignoreSafeArea="all" colorScheme="dark" style={MONTH}>
      <DatePicker
        title="Day"
        selection={noon(day)}
        range={{ start: noon(first), end: noon(last) }}
        displayedComponents={['date']}
        onDateChange={(date) => {
          const chosen = dayOf(date);
          if (chosen === day) return;
          haptic('select');
          onDay(chosen);
        }}
        modifiers={[datePickerStyle('graphical'), tint(action), frame(MONTH)]}
      />
    </Host>
  );
}
const MONTH = { width: 320, height: 330 };
/** In the middle of the day, so no time zone's change of the clock moves it to another. */
const noon = (day: string) => new Date(dateOf(day).setHours(12, 0, 0, 0));

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = [0, 15, 30, 45];
/** How long a time that can't be stays before the wheels roll back from it. */
const BACK = 350;
const QUARTER = 15 * 60_000;

/** The phone's own wheels, by the quarter hour. What can't be is fainter, and they roll back from it. */
export function TimePicker({ label, at, first, last, onAt }: TimePickerProps) {
  const [shown, setShown] = useState<Parts>(() => partsOf(at));
  const [text, faint] = [
    useCSSVariable('--color-text') as string,
    useCSSVariable('--color-secondary-strong') as string,
  ];
  // Another day, or a time that can't be: the wheels follow.
  const real = JSON.stringify(partsOf(at));
  useEffect(() => {
    if (JSON.stringify(shown) === real) return;
    const id = setTimeout(() => setShown(JSON.parse(real) as Parts), BACK);
    return () => clearTimeout(id);
  }, [shown, real]);
  const turn = (to: Partial<Parts>) => {
    const next = { ...shown, ...to };
    setShown(next);
    onAt(inside(timeOf(next, at), first, last));
  };
  const works = (parts: Parts) => {
    const t = timeOf(parts, at);
    // The first may be now, between two quarters.
    return t > first - QUARTER && t <= last;
  };
  const wheel = <K extends keyof Parts>(
    name: string,
    key: K,
    options: { value: number; says: string; can: boolean }[],
    read: (value: number) => Parts[K],
  ) => (
    <Picker
      label={name}
      selection={Number(shown[key])}
      onSelectionChange={(v) => turn({ [key]: read(Number(v)) } as Partial<Parts>)}
      modifiers={[
        pickerStyle('wheel'),
        accessibilityLabel(`${label}, ${name}`),
        frame({ width: WHEEL, height: WHEELS.height }),
        clipped(),
      ]}>
      {options.map((o) => (
        <Text key={o.value} modifiers={[tag(o.value), foregroundStyle(o.can ? text : faint)]}>
          {o.says}
        </Text>
      ))}
    </Picker>
  );
  return (
    <Host ignoreSafeArea="all" colorScheme="dark" style={WHEELS}>
      <HStack spacing={0}>
        {wheel(
          'hour',
          'hour',
          HOURS.map((hour) => ({
            ...{ value: hour, says: String(hour) },
            can: MINUTES.some((minute) => works({ ...shown, hour, minute })),
          })),
          (v) => v,
        )}
        {wheel(
          'minutes',
          'minute',
          MINUTES.map((minute) => ({
            ...{ value: minute, says: String(minute).padStart(2, '0') },
            can: works({ ...shown, minute }),
          })),
          (v) => v,
        )}
        {wheel(
          'AM or PM',
          'pm',
          [false, true].map((pm) => ({
            ...{ value: Number(pm), says: pm ? 'PM' : 'AM' },
            can: HOURS.some((hour) => MINUTES.some((minute) => works({ pm, hour, minute }))),
          })),
          Boolean,
        )}
      </HStack>
    </Host>
  );
}
const WHEEL = 72;
const WHEELS = { width: 3 * WHEEL, height: 196 };
