import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import { DRAWN, VIEWBOX } from '../../../supabase/functions/_shared/wordmark';

/**
 * The salt wordmark: Instrument Serif "salt" with smoothed joins and the tilted salt-cube full
 * stop, drawn on the design canvas ("Logo · claw" board). Height sets the size; width follows.
 */
const RATIO = 1023.8 / 760;

export function Wordmark({ height = 24 }: { height?: number }) {
  const color = useCSSVariable('--color-text') as string | undefined;
  return (
    <View accessibilityRole="header" accessibilityLabel="salt">
      <Svg width={height * RATIO} height={height} viewBox={VIEWBOX}>
        <Path d={DRAWN} fill={color} />
      </Svg>
    </View>
  );
}
