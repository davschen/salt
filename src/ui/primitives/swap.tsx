import { BlurView } from 'expo-blur';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, LayoutAnimation, View } from 'react-native';

const AnimatedBlur = Animated.createAnimatedComponent(BlurView);

/**
 * Swaps what it shows when `value` changes: the old content blurs, fades and slides out to one
 * side while the new one comes in from the other (from the right when `value` goes up). Reduce
 * Motion just swaps. A change in height (more or fewer lines) glides, moving what's around it.
 * Drawn for on-video screens (the blur is dark).
 */
export function Swap({
  value,
  render,
  className,
  fill = false,
}: {
  value: number;
  /** Draws the content for a value (the old one stays up until it has slid out). */
  render: (value: number) => ReactNode;
  className?: string;
  /** Fill the space it's given (a scrolling step); otherwise it sizes to its content. */
  fill?: boolean;
}) {
  const [shown, setShown] = useState(value);
  // -1 to 1 through a swap: 0 is settled.
  const [swap] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (value === shown) return;
    const dir = value > shown ? 1 : -1;
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live) return;
      if (still) {
        setShown(value);
        return;
      }
      Animated.timing(swap, { toValue: -dir, duration: 140, useNativeDriver: false }).start(
        ({ finished }) => {
          if (!finished || !live) return;
          // A taller or shorter step moves what's around it smoothly, not in a jump.
          LayoutAnimation.configureNext(
            LayoutAnimation.create(220, 'easeInEaseOut', LayoutAnimation.Properties.opacity),
          );
          setShown(value);
          swap.setValue(dir);
          Animated.timing(swap, { toValue: 0, duration: 220, useNativeDriver: false }).start();
        },
      );
    });
    return () => {
      live = false;
    };
  }, [value, shown, swap]);

  const away = swap.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 0, 1] });
  return (
    <View className={className}>
      <Animated.View
        className={fill ? 'flex-1' : undefined}
        style={{
          opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [
            { translateX: swap.interpolate({ inputRange: [-1, 1], outputRange: [-24, 24] }) },
          ],
        }}>
        {render(shown)}
      </Animated.View>
      <AnimatedBlur
        pointerEvents="none"
        tint="dark"
        intensity={away.interpolate({ inputRange: [0, 1], outputRange: [0, 24] })}
        // Gone when settled: some platforms tint a blur even at no intensity.
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: away }}
      />
    </View>
  );
}
