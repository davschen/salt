import MaskedViewBase from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, type ViewProps } from 'react-native';
import Animated, { type AnimatedProps } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { stops, thinning } from './top-blur-stops';

/** Its own types don't know React 19. */
const MaskedView = MaskedViewBase as unknown as ComponentType<
  ViewProps & { maskElement: ReactElement }
>;

/** Reduce Transparency: only the page's colour then. */
function usePlain() {
  const [plain, setPlain] = useState(Platform.OS !== 'ios');
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setPlain);
    const heard = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setPlain);
    return () => heard.remove();
  }, []);
  return plain;
}

/**
 * The top of every page that scrolls: what goes under the clock is blurred and takes the page's colour, strongest
 * at the phone's edge and nothing at the lower end, so there's never a line. `height`: to a little below what floats
 * there. `style`: how much of it shows (nothing while the page is at its top).
 */
export function TopBlur({
  height,
  style,
}: {
  height: number;
  style?: AnimatedProps<ViewProps>['style'];
}) {
  const color = useCSSVariable('--color-background') as string;
  const plain = usePlain();
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, height }, style]}>
      {plain ? null : (
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={
            <LinearGradient {...thinning(color, 'blur')} locations={stops} style={{ flex: 1 }} />
          }>
          {/* As little blur as this: iOS's own tint stays within 1 of 255 of the page's color. */}
          <BlurView intensity={14} tint="default" style={StyleSheet.absoluteFill} />
        </MaskedView>
      )}
      <LinearGradient
        {...thinning(color, 'color')}
        locations={stops}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}
