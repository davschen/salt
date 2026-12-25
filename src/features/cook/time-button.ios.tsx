import DateTimePicker from '@react-native-community/datetimepicker';
import { useCSSVariable } from 'uniwind';

import { WithPanel } from './panel';
import { QUARTER, type TimeButtonProps } from './time-button-types';

/** About as large as Apple's own: they say it themselves once they're there. */
const SIZE = { date: { width: 320, height: 330 }, time: { width: 280, height: 216 } };

/**
 * A day or a time you can change: a flat button, like − and +, and Apple's calendar or wheels in a flat panel that
 * grows out of it. Those are `datetimepicker`'s, since SwiftUI's know no quarter hours. Dark, as cook mode is,
 * whatever the phone's own mode.
 */
export function TimeButton(props: TimeButtonProps) {
  const { mode, label, says, at, first, last, edge = 'right', onPick } = props;
  const action = useCSSVariable('--color-action') as string;
  return (
    <WithPanel label={label} says={says} edge={edge} guess={SIZE[mode]}>
      <DateTimePicker
        mode={mode}
        display={mode === 'date' ? 'inline' : 'spinner'}
        accessibilityLabel={label}
        value={new Date(at)}
        minimumDate={new Date(first)}
        maximumDate={new Date(last)}
        minuteInterval={QUARTER}
        themeVariant="dark"
        accentColor={action}
        style={SIZE[mode]}
        onValueChange={(_, date) => {
          if (date.getTime() !== at) onPick(date.getTime());
        }}
      />
    </WithPanel>
  );
}
