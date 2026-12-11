import { Plus, Search } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/ui';

import { Wordmark } from './wordmark';

/** Home top bar: new recipe on the left, the wordmark centered, search on the right. */
export function TopBar({ onNew, onSearch }: { onNew: () => void; onSearch: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row items-center justify-between bg-background px-3 pb-2"
      style={{ paddingTop: insets.top + 8 }}>
      <IconButton icon={Plus} label="New recipe" iconSize={24} onPress={onNew} />
      <Wordmark height={24} />
      <IconButton icon={Search} label="Search" iconSize={24} onPress={onSearch} />
    </View>
  );
}
