import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { type AnimatedProps } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { stops, thinning } from './top-blur-stops';

/** The web's own blur, thinned out by a mask. */
export function TopBlur({
  height,
  style,
}: {
  height: number;
  style?: AnimatedProps<ViewProps>['style'];
}) {
  const color = useCSSVariable('--color-background') as string;
  const { colors } = thinning(color, 'blur');
  const mask = `linear-gradient(${colors.map((c, i) => `${c} ${stops[i]! * 100}%`).join(', ')})`;
  const blur = { backdropFilter: 'blur(12px)', maskImage: mask } as ViewStyle;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, height }, style]}>
      <View style={[StyleSheet.absoluteFill, blur]} />
      <LinearGradient
        {...thinning(color, 'color')}
        locations={stops}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}
