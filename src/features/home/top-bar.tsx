import { Bell, Plus, Search } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/ui';

import { Wordmark } from './wordmark';

/** Home top bar: new recipe on the left, the wordmark centered, the bell and search on the right. */
/** `lined` draws the bottom border once the feed has scrolled under the bar. */
export function TopBar({
  onNew,
  onNews,
  hasNews,
  onSearch,
  lined = false,
}: {
  onNew: () => void;
  onNews: () => void;
  /** Something you haven't seen: a dot on the bell. */
  hasNews: boolean;
  onSearch: () => void;
  lined?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={`flex-row items-center justify-between border-b bg-background px-3 pb-2 ${lined ? 'border-background-strong' : 'border-transparent'}`}
      style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-1 flex-row">
        <IconButton icon={Plus} label="New recipe" iconSize={24} onPress={onNew} />
      </View>
      <Wordmark height={24} />
      <View className="flex-1 flex-row justify-end gap-2">
        <View>
          <IconButton
            icon={Bell}
            label={hasNews ? 'Notifications, new' : 'Notifications'}
            iconSize={24}
            onPress={onNews}
          />
          {hasNews ? (
            <View
              pointerEvents="none"
              className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-like"
            />
          ) : null}
        </View>
        <IconButton icon={Search} label="Search" iconSize={24} onPress={onSearch} />
      </View>
    </View>
  );
}
