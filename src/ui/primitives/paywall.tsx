import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { Avatar } from './avatar';
import { Button } from './button';
import { OnVideo } from './on-video';
import { Text } from './text';
import { useReducedMotion } from '../reduced-motion';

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
  onPage,
  card,
  already = false,
}: {
  /** The creator: their name as on their page, and their picture if they have one. */
  creator: { name: string; photo?: string };
  price: number;
  onSubscribe: () => void;
  /** Opens the creator's page. */
  onPage: () => void;
  /** Their free trial is over and the card was declined: another card, not another subscription. */
  card?: { busy: boolean; change: () => unknown };
  /** Already up where the video came from (a Home card at its paid mark): no fade in again. */
  already?: boolean;
}) {
  // 0 to 1 as the video blurs and dims; the words follow in the last part.
  const [shown] = useState(() => new Animated.Value(already ? 1 : 0));
  const still = useReducedMotion();
  useEffect(() => {
    if (still || already) shown.setValue(1);
    else Animated.timing(shown, { toValue: 1, duration: 600, useNativeDriver: false }).start();
  }, [shown, still, already]);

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
          <Avatar name={creator.name} photo={creator.photo} size="lg" />
          {/* The words sit close together (8), further from the picture and buttons (24). */}
          <View className="items-center gap-2">
            <Text variant="title" className="text-center">
              {card ? 'Change your\u00a0card' : 'Subscribe for more'}
            </Text>
            <Text tone="muted" className="text-center">
              {card
                ? `Your free trial of ${creator.name} is over, and your card didn’t go\u00a0through.`
                : `The full video is only available for paid subscribers of ${creator.name}.`}
            </Text>
          </View>
          <View className="flex-row gap-2">
            <Button variant="secondary" label="Go to page" onPress={onPage} />
            {card ? (
              <Button label="Change card" loading={card.busy} onPress={() => void card.change()} />
            ) : (
              <Button label={`Subscribe · $${price}/month`} onPress={onSubscribe} />
            )}
          </View>
        </Animated.View>
      </View>
    </OnVideo>
  );
}
