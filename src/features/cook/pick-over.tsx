import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, View } from 'react-native';

import { QUARTER, type PickOverProps } from './pick-over-types';

/** Android: a tap opens the system's own dialog. It can't limit the time: the screen takes the nearest. */
export function PickOver({ mode, label, at, first, last, onPick, children }: PickOverProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() =>
        DateTimePickerAndroid.open({
          ...{ mode, value: new Date(at), minuteInterval: QUARTER },
          ...(mode === 'date' && { minimumDate: new Date(first), maximumDate: new Date(last) }),
          onValueChange: (_, date) => onPick(date.getTime()),
        })
      }>
      <View pointerEvents="none">{children}</View>
    </Pressable>
  );
}
