import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe } from '@/data';
import { useVisited } from '@/lib/first-visit';
import { Divider, SkeletonGrid, Text } from '@/ui';

import { SavesScreen } from './saves-screen';

/** Saves before its first visit: the title and counts (already on the phone), then skeletons. */
export function SavesPlaceholder() {
  const insets = useSafeAreaInsets();
  const count = useMe((m) => m.saved.length);
  const folders = useMe((m) => m.folders.length);
  return (
    <View className="flex-1 bg-background">
      <View className="gap-1 px-5 pb-4" style={{ paddingTop: insets.top + 68 }}>
        <Text variant="title">Saves</Text>
        <Text tone="muted">
          {count} {count === 1 ? 'recipe' : 'recipes'}
          {folders ? ` · ${folders} ${folders === 1 ? 'collection' : 'collections'}` : ''}
        </Text>
      </View>
      <Divider />
      <View className="pt-4">
        <SkeletonGrid count={4} />
      </View>
    </View>
  );
}

/** The Saves tab: its placeholder until first visited, then the page (see useVisited). */
export function SavesTab() {
  return useVisited() ? <SavesScreen /> : <SavesPlaceholder />;
}
