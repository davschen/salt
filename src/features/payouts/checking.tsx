import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Text, useReducedMotion } from '@/ui';

const SAYS = 'Checking with Stripe';

/** Over Stripe's page, or our sheet, from when they're done there until we know: it fades in, in the same place. */
export function Checking({ on }: { on: 'background' | 'surface' }) {
  const wait = useCSSVariable('--color-text-muted') as string;
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) shown.setValue(1);
    else Animated.timing(shown, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  }, [shown, still]);
  useEffect(() => AccessibilityInfo.announceForAccessibility(SAYS), []);
  return (
    <Animated.View
      accessibilityViewIsModal
      className={`absolute inset-0 items-center justify-center gap-5 px-5 ${on === 'surface' ? 'bg-surface' : 'bg-background'}`}
      style={{ opacity: shown }}>
      <ActivityIndicator size="large" color={wait} />
      <View className="gap-1">
        <Text variant="heading" className="text-center">
          {SAYS}
        </Text>
        <Text tone="muted" className="text-center">
          This takes a few seconds
        </Text>
      </View>
    </Animated.View>
  );
}
