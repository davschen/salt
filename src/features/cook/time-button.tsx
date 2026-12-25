import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Button } from '@/ui';

import { QUARTER, type TimeButtonProps } from './time-button-types';

/** Android: a tap opens the system's own dialog. It can't limit the time: the screen takes the nearest. */
export function TimeButton({ mode, label, says, at, first, last, onPick }: TimeButtonProps) {
  return (
    <Button
      size="sm"
      variant="secondary"
      label={says}
      accessibilityLabel={`${label}, ${says}`}
      onPress={() =>
        DateTimePickerAndroid.open({
          ...{ mode, value: new Date(at), minuteInterval: QUARTER },
          ...(mode === 'date' && { minimumDate: new Date(first), maximumDate: new Date(last) }),
          onValueChange: (_, date) => onPick(date.getTime()),
        })
      }
    />
  );
}
