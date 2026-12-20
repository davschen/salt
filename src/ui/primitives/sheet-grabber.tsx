import { View } from 'react-native';

/** The sheet's grabber: ours, as the system's can't be moved. 36 by 5, 10 from the top, 16 to the content. */
export function SheetGrabber() {
  return (
    <View pointerEvents="none" className="items-center bg-surface pt-2.5 pb-4">
      <View className="h-1.25 w-9 rounded-full bg-surface-strong" />
    </View>
  );
}
