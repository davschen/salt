import { Play } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';

import { Icon } from './icon';
import { blurBy } from './swap';

/**
 * The play button over a paused video (design system registry), drawn only, never tapped: the
 * video under it takes the tap. On pause it comes into focus, the disc first, then the glyph;
 * on play the reverse, the glyph blurring away first. Reduce Motion just shows or hides it.
 */
export function PlayBadge({ visible }: { visible: boolean }) {
  // 0 hidden, 1 shown and sharp; the disc leads, the glyph follows.
  const [t] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live) return;
      const done = ({ finished }: { finished: boolean }) => {
        if (finished && live && !visible) setMounted(false);
      };
      if (still) {
        t.setValue(visible ? 1 : 0);
        done({ finished: true });
        return;
      }
      Animated.timing(t, {
        toValue: visible ? 1 : 0,
        duration: visible ? 420 : 300,
        useNativeDriver: false,
      }).start(done);
    });
    return () => {
      live = false;
    };
  }, [visible, t]);

  if (!mounted) return null;
  return (
    <View pointerEvents="none" className="h-14 w-14">
      <Animated.View
        className="absolute inset-0 rounded-full bg-scrim/40"
        style={{
          opacity: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 1, 1] }),
          ...blurBy(t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [10, 0, 0] })),
          transform: [
            { scale: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1.15, 1, 1] }) },
          ],
        }}
      />
      <Animated.View
        className="absolute inset-0 items-center justify-center"
        style={{
          opacity: t.interpolate({ inputRange: [0, 0.35, 0.85, 1], outputRange: [0, 0, 1, 1] }),
          ...blurBy(t.interpolate({ inputRange: [0, 0.35, 0.85, 1], outputRange: [10, 10, 0, 0] })),
          transform: [
            {
              scale: t.interpolate({
                inputRange: [0, 0.35, 0.85, 1],
                outputRange: [1.2, 1.2, 1, 1],
              }),
            },
          ],
        }}>
        <Icon icon={Play} size={28} filled />
      </Animated.View>
    </View>
  );
}
