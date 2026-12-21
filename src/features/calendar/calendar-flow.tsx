import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { Avatar, Button, Sheet, Text } from '@/ui';

import { AddDrawer } from './add-drawer';

/**
 * Mounted once at the root: the add drawer (which day and meal), and the bar that explains a
 * paid recipe needs a subscription first. State: `@/lib/calendar-flow`.
 */
export function CalendarFlow() {
  const insets = useSafeAreaInsets();
  const shadow = useCSSVariable('--shadow-float') as string | undefined;
  const { entryId, drawer, locked, lapsed, close, hideLocked } = useCalendarFlow();

  // The bar goes away by itself after a few seconds.
  useEffect(() => {
    if (!locked) return;
    const t = setTimeout(hideLocked, 5000);
    return () => clearTimeout(t);
  }, [locked, hideLocked]);

  return (
    <>
      {locked ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 px-5"
          style={{ bottom: insets.bottom + TAB_BAR_CLEARANCE }}>
          <View
            accessibilityLiveRegion="polite"
            className="flex-row items-center gap-3 rounded-lg border border-surface-subtle bg-surface py-2.5 pr-2.5 pl-3"
            style={{ boxShadow: shadow }}>
            <Avatar name={locked.name} photo={locked.photo} size="md" />
            <Text variant="label" className="flex-1">
              {lapsed
                ? `Your subscription to ${locked.name} ended. Resubscribe to cook this.`
                : `Subscribe to ${locked.name} to add this to your calendar`}
            </Text>
            <Button
              label={lapsed ? 'Resubscribe' : 'Subscribe'}
              size="sm"
              onPress={() => {
                hideLocked();
                router.push(`/subscribe/${locked.id}`);
              }}
            />
          </View>
        </View>
      ) : null}
      <Sheet open={drawer} onClose={close} label="Add to calendar">
        {entryId ? <AddDrawer entryId={entryId} /> : null}
      </Sheet>
    </>
  );
}
