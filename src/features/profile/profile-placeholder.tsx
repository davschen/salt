import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useVisited } from '@/lib/first-visit';
import { Divider, Skeleton, SkeletonGrid } from '@/ui';

import { ProfileScreen } from './profile-screen';

/** Profile before its first visit: the header's shapes as skeletons (no fetching yet). */
export function ProfilePlaceholder() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 24 }}>
      <View className="items-center gap-5 px-5 pb-5">
        <Skeleton className="h-24 w-24 rounded-full" />
        <View className="items-center gap-2">
          <Skeleton className="h-9 w-48 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
        </View>
        <Skeleton className="h-12 self-stretch rounded-md" />
      </View>
      <Divider />
      <SkeletonGrid count={4} />
    </View>
  );
}

/** The Profile tab: its placeholder until first visited, then the page (see useVisited). */
export function ProfileTab() {
  return useVisited() ? <ProfileScreen /> : <ProfilePlaceholder />;
}
