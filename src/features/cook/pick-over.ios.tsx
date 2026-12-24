import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { haptic } from '@/ui';

import { QUARTER, type PickOverProps } from './pick-over-types';

/** Too faint to see. Any less, and iOS no longer gives it your taps. */
const UNSEEN = 0.02;

/**
 * Tap what's in it, and iOS opens its own calendar or time wheels from there: its glass, its animation, its
 * way of closing. It's the system's compact picker, lying unseen over ours, as large as that.
 */
export function PickOver({ mode, label, at, first, last, onPick, children }: PickOverProps) {
  const action = useCSSVariable('--color-action') as string;
  const [ours, oursIs] = useSize();
  const [its, itsIs] = useSize();
  const over =
    ours && its
      ? [{ scaleX: ours.width / its.width }, { scaleY: ours.height / its.height }]
      : undefined;
  return (
    <View onLayout={oursIs}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {children}
      </View>
      <View
        onLayout={itsIs}
        className="absolute top-0 left-0"
        style={{ opacity: UNSEEN, transformOrigin: 'left top', transform: over }}>
        <DateTimePicker
          mode={mode}
          display="compact"
          accessibilityLabel={label}
          value={new Date(at)}
          minimumDate={new Date(first)}
          maximumDate={new Date(last)}
          minuteInterval={QUARTER}
          themeVariant="dark"
          accentColor={action}
          onValueChange={(_, date) => {
            if (date.getTime() === at) return;
            haptic('select');
            onPick(date.getTime());
          }}
        />
      </View>
    </View>
  );
}

function useSize() {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width && layout.height) setSize({ width: layout.width, height: layout.height });
  };
  return [size, measure] as const;
}
