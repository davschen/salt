import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/** The salt cube, the logo's period: Salt's own picks (the badge on a card, Home's first head). */
export function Cube({ size, colorToken }: { size: number; colorToken: string }) {
  const color = useCSSVariable(colorToken) as string | undefined;
  return (
    <Svg width={size} height={size} viewBox="0 0 2 2">
      <Path d="M1 0 L2 1 L1 2 L0 1 Z" fill={color} />
    </Svg>
  );
}
