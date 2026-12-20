import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View, type ViewProps } from 'react-native';

import { useTileWidth } from './grid';

/**
 * Where content will be, while it loads: a `secondary` block that breathes gently (still when
 * Reduce Motion is on). Size and round it with `className`, like the thing it stands in for.
 * Screen readers hear nothing; put `accessibilityLabel="Loading"` on the group instead.
 */
export function Skeleton({ className, style, ...rest }: ViewProps & { className?: string }) {
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(fade, { toValue: 0.55, duration: 900, useNativeDriver: true }),
          Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [fade]);
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={`bg-secondary ${className ?? ''}`}
      style={[{ opacity: fade }, style]}
      {...rest}
    />
  );
}

/** A two-column grid of 4:5 tiles while recipes load (Saves, collections, profile, creator). */
export function SkeletonGrid({ count = 4 }: { count?: number }) {
  const width = useTileWidth(2);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      className="flex-row flex-wrap gap-0.5">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5]" style={{ width }} />
      ))}
    </View>
  );
}
