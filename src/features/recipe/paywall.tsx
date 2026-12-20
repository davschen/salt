import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';

import type { Creator } from '@/data';
import { Button, Text } from '@/ui';

const AnimatedBlur = Animated.createAnimatedComponent(BlurView);

/**
 * Shown over a paid recipe once its free intro ends: the video blurs heavily and dims as it
 * pauses (no pause button), then says it's paid and offers to subscribe.
 */
export function Paywall({ creator, onSubscribe }: { creator: Creator; onSubscribe: () => void }) {
  // 0 to 1 as the video blurs and dims; the words follow in the last part.
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) shown.setValue(1);
      else Animated.timing(shown, { toValue: 1, duration: 600, useNativeDriver: false }).start();
    });
  }, [shown]);

  return (
    <View className="absolute inset-0">
      <AnimatedBlur
        pointerEvents="none"
        tint="dark"
        intensity={shown.interpolate({ inputRange: [0, 1], outputRange: [0, 90] })}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <Animated.View
        pointerEvents="none"
        className="absolute inset-0 bg-scrim"
        style={{ opacity: shown.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }) }}
      />
      <Animated.View
        accessibilityViewIsModal
        className="flex-1 items-center justify-center gap-2 px-8"
        style={{
          opacity: shown.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }),
          transform: [
            { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
          ],
        }}>
        <Text variant="title" className="text-center">
          This video is paid
        </Text>
        <Text tone="muted" className="text-center">
          Subscribe to see more
        </Text>
        <View className="pt-4">
          <Button label={`Subscribe · $${creator.price}/month`} onPress={onSubscribe} />
        </View>
      </Animated.View>
    </View>
  );
}
