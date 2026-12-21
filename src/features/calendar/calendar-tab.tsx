import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useVisited } from '@/lib/first-visit';
import { Skeleton, Text } from '@/ui';

import { CalendarScreen } from './calendar-screen';

/** Calendar before its first visit: the title, then skeleton day columns. */
export function CalendarPlaceholder() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background">
      <View className="gap-1 px-5 pb-4" style={{ paddingTop: insets.top + 68 }}>
        <Text variant="title">Calendar</Text>
      </View>
      <View className="gap-4 px-5">
        <Skeleton className="h-9 rounded-full" />
        <View className="flex-row gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-[3/4] flex-1 rounded-md" />
          ))}
        </View>
      </View>
    </View>
  );
}

/** The Calendar tab: its placeholder until first visited, then the page (see useVisited). */
export function CalendarTab() {
  return useVisited() ? <CalendarScreen /> : <CalendarPlaceholder />;
}
