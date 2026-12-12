import { Plus, Search } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/ui';

import { Wordmark } from './wordmark';

/** Home top bar: new recipe on the left, the wordmark centered, search on the right. */
/** `lined` draws the bottom border once the feed has scrolled under the bar. */
export function TopBar({
  onNew,
  onSearch,
  lined = false,
}: {
  onNew: () => void;
  onSearch: () => void;
  lined?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={`flex-row items-center justify-between border-b bg-background px-3 pb-2 ${lined ? 'border-background-strong' : 'border-transparent'}`}
      style={{ paddingTop: insets.top + 8 }}>
      <IconButton icon={Plus} label="New recipe" iconSize={24} onPress={onNew} />
      <Wordmark height={24} />
      <IconButton icon={Search} label="Search" iconSize={24} onPress={onSearch} />
    </View>
  );
}
