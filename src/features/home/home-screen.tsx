import { View } from 'react-native';

import { Text } from '@/ui';

import { TopBar } from './top-bar';

/** Home. Step 2 (app shell): the top bar only; the feed arrives in step 3. */
export function HomeScreen() {
  return (
    <View className="flex-1 bg-background">
      <TopBar onNew={() => {}} onSearch={() => {}} />
      <View className="gap-2 px-5 pt-16">
        <Text variant="title">Home</Text>
        <Text tone="muted">Salt picks and New on salt come next.</Text>
      </View>
    </View>
  );
}
