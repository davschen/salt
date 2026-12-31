import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import { DRAWN, VIEWBOX } from '../../../supabase/functions/_shared/wordmark';

const RATIO = 1023.8 / 760;

/**
 * The logo, to stand in the middle of something: the letters are what's centered, so it moves 7.2% of its width to
 * the right and 9% of its height up (design system, 11). Height sets the size; width follows.
 */

export function Wordmark({ height = 24 }: { height?: number }) {
  const color = useCSSVariable('--color-text') as string | undefined;
  return (
    <View accessibilityRole="header" accessibilityLabel="Salt">
      <Svg
        width={height * RATIO}
        height={height}
        viewBox={VIEWBOX}
        style={{
          transform: [{ translateX: 0.072 * height * RATIO }, { translateY: -0.09 * height }],
        }}>
        <Path d={DRAWN} fill={color} />
      </Svg>
    </View>
  );
}
