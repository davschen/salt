import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { aboveTabBar, setBar } from '@/lib/layout';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { go } from '@/lib/recipe-layer';
import { Avatar, Button, Floating, Sheet, Text, useFloatShadow } from '@/ui';

import { AddDrawer } from './add-drawer';

/**
 * Mounted once at the root: the add drawer (which day and meal), and the bar that explains a
 * paid recipe needs a subscription first. State: `@/lib/calendar-flow`.
 */
export function CalendarFlow() {
  const { entryId, drawer, close } = useCalendarFlow();
  return (
    <>
      <LockedBar />
      <Sheet open={drawer} onClose={close} label="Add to calendar">
        {entryId ? <AddDrawer entryId={entryId} /> : null}
      </Sheet>
    </>
  );
}

/** How long the bar stays. */
const STAY = 5000;

/** "Subscribe to … to add this": in the Continue bar's place for a few seconds, over the tab bar. */
function LockedBar() {
  const insets = useSafeAreaInsets();
  const shadow = useFloatShadow();
  const { locked, lockedRecipe, lapsed, hideLocked } = useCalendarFlow();
  useEffect(() => {
    if (!locked) setBar('locked', 0);
  }, [locked]);
  return (
    <Floating
      item={locked && { creator: locked, lapsed, recipe: lockedRecipe }}
      id={locked && `${locked.id}-${lapsed}`}
      bottom={aboveTabBar(insets.bottom)}
      stay={STAY}
      onAway={hideLocked}>
      {(item) => (
        <View
          accessibilityLiveRegion="polite"
          accessibilityHint="Swipe down to dismiss"
          onLayout={(e) => locked && setBar('locked', e.nativeEvent.layout.height)}
          className="flex-row items-center gap-3 rounded-lg border border-surface-subtle bg-surface py-2.5 pr-2.5 pl-3"
          style={shadow}>
          <Avatar name={item.creator.name} photo={item.creator.photo} size="md" />
          <Text variant="label" className="flex-1">
            {item.lapsed
              ? `Your subscription to ${item.creator.name} ended. Resubscribe to cook this.`
              : `Subscribe to ${item.creator.name} to add this to your calendar`}
          </Text>
          <Button
            label={item.lapsed ? 'Resubscribe' : 'Subscribe'}
            size="sm"
            onPress={() => {
              hideLocked();
              go(
                router,
                `/subscribe/${item.creator.id}${item.recipe ? `?recipe=${item.recipe}` : ''}`,
              );
            }}
          />
        </View>
      )}
    </Floating>
  );
}
