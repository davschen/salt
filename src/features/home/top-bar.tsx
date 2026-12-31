import { Bell, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { IconButton } from '@/ui';

import { BAR, type Hidden } from './hiding-bar';
import { Wordmark } from './wordmark';

/**
 * Home top bar: new recipe on the left, the wordmark centered, the bell and search on the right. It lies over the
 * top of the feed, with nothing behind it but the page's blur, and slides away under the clock (`useHidingBar`).
 */
export function TopBar({
  onNew,
  onNews,
  hasNews,
  onSearch,
  hidden,
}: {
  onNew: () => void;
  onNews: () => void;
  /** Something you haven't seen: a dot on the bell. */
  hasNews: boolean;
  onSearch: () => void;
  hidden: Hidden;
}) {
  // All the way out: nothing in it can be tapped or read out.
  const [gone, setGone] = useState(false);
  useAnimatedReaction(
    () => hidden.get() >= BAR,
    (now, was) => {
      if (now !== was) scheduleOnRN(setGone, now);
    },
  );
  // Gone before it reaches the clock.
  const slid = useAnimatedStyle(() => ({
    opacity: interpolate(hidden.get(), [8, 32], [1, 0], 'clamp'),
    transform: [{ translateY: -hidden.get() }],
  }));
  return (
    <Animated.View
      pointerEvents={gone ? 'none' : 'auto'}
      accessibilityElementsHidden={gone}
      importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
      className="absolute inset-x-0 top-0 flex-row items-center justify-between px-3 pb-px"
      style={[{ height: BAR }, slid]}>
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
    </Animated.View>
  );
}
