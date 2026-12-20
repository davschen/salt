import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';

import { Button } from './button';
import { OnVideo } from './on-video';
import { Text } from './text';

const AnimatedBlur = Animated.createAnimatedComponent(BlurView);

/**
 * Shown over a paid recipe's video once its free intro ends (the full player and Home's cards):
 * the video blurs heavily and dims as it stops (no play button), then says it's paid and
 * offers to subscribe at the creator's price. Always on-video colours.
 */
export function Paywall({
  creator,
  price,
  onSubscribe,
}: {
  /** The creator's name, as shown on their page. */
  creator: string;
  price: number;
  onSubscribe: () => void;
}) {
  // 0 to 1 as the video blurs and dims; the words follow in the last part.
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) shown.setValue(1);
      else Animated.timing(shown, { toValue: 1, duration: 600, useNativeDriver: false }).start();
    });
  }, [shown]);

  return (
    <OnVideo>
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
          className="flex-1 items-center justify-center gap-6 px-8"
          style={{
            opacity: shown.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }),
            transform: [
              { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
            ],
          }}>
          {/* The words sit close together (8), further from the button (24). */}
          <View className="items-center gap-2">
            <Text variant="title" className="text-center">
              Subscribe to see more
            </Text>
            <Text tone="muted" className="text-center">
              {`The full video is only available for paid subscribers of ${creator}.`}
            </Text>
          </View>
          <Button label={`Subscribe · $${price}/month`} onPress={onSubscribe} />
        </Animated.View>
      </View>
    </OnVideo>
  );
}
