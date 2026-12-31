import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Creator } from '@/data';
import { AddSheet } from '@/lib/add-drawer';
import { useChangeCard } from '@/lib/card-declined';
import { aboveTabBar, setBar } from '@/lib/layout';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { go } from '@/lib/recipe-layer';
import { Avatar, Button, Floating, Text, useFloatShadow } from '@/ui';

/**
 * Mounted once at the root: the add drawer (which day and meal), and the bar that explains a
 * paid recipe needs a subscription first. State: `@/lib/calendar-flow`.
 */
export function CalendarFlow() {
  const cooking = usePathname().startsWith('/cook/');
  return (
    <>
      <LockedBar />
      {/* Cook mode covers this one, and has its own. */}
      {cooking ? null : <AddSheet />}
    </>
  );
}

/** How long the bar stays. */
const STAY = 5000;

/** "Subscribe to … to add this": in the Continue bar's place for a few seconds, over the tab bar. */
function LockedBar() {
  const insets = useSafeAreaInsets();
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
      {(item) => <LockedCard item={item} />}
    </Floating>
  );
}

/** Its own part, so it keeps its words while it slides away. */
function LockedCard({ item }: { item: { creator: Creator; lapsed: boolean; recipe?: string } }) {
  const shadow = useFloatShadow();
  const { locked, hideLocked } = useCalendarFlow();
  const card = useChangeCard(item.creator.id);
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityHint="Swipe down to dismiss"
      onLayout={(e) => locked && setBar('locked', e.nativeEvent.layout.height)}
      className="flex-row items-center gap-3 rounded-lg border border-surface-subtle bg-surface py-2.5 pr-2.5 pl-3"
      style={shadow}>
      <Avatar name={item.creator.name} photo={item.creator.photo} size="md" />
      <Text variant="label" className="flex-1">
        {card.unpaid
          ? `Your card didn’t go through. Change it to ${item.lapsed ? 'cook this' : 'add this to your calendar'}.`
          : item.lapsed
            ? `Your subscription to ${item.creator.name} ended. Resubscribe to cook this.`
            : `Subscribe to ${item.creator.name} to add this to your calendar`}
      </Text>
      <Button
        label={card.unpaid ? 'Change card' : item.lapsed ? 'Resubscribe' : 'Subscribe'}
        size="sm"
        onPress={() => {
          hideLocked();
          if (card.unpaid) return void card.change();
          go(router, `/subscribe/${item.creator.id}${item.recipe ? `?recipe=${item.recipe}` : ''}`);
        }}
      />
    </View>
  );
}
