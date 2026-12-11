import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/ui';

/** Empty state for a tab that isn't designed yet: its name in title type and what will live there. */
export function TabPlaceholder({ title, description }: { title: string; description: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 gap-2 bg-background px-5" style={{ paddingTop: insets.top + 72 }}>
      <Text variant="title">{title}</Text>
      <Text tone="muted">{description}</Text>
    </View>
  );
}
