import { Plus } from 'lucide-react-native';
import { Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarClearance } from '@/lib/layout';
import { Button, Text } from '@/ui';

/**
 * End of the feed: "Make the next one", the height of a recipe card, on the surface fill. The
 * whole block starts a new recipe; the small button makes that obvious.
 */
export function EndCap({ onNew }: { onNew: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Make the next one: start a new recipe"
      onPress={onNew}
      className="mt-18 justify-end gap-5 border-t border-surface-subtle bg-surface px-5 pt-10"
      style={{ minHeight: width * 1.25 + 130, paddingBottom: insets.bottom + clearance + 16 }}>
      <Text variant="display">Make the next one</Text>
      <Text tone="muted">
        Creators on salt keep 90% of what subscribers pay, minus card fees. Post a recipe and start
        earning.
      </Text>
      <Button
        label="New recipe"
        size="sm"
        icon={Plus}
        className="mt-2 self-start"
        onPress={onNew}
      />
    </Pressable>
  );
}
