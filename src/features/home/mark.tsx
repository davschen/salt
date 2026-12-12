import Svg, { Path, Rect } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/**
 * The salt mark: a diamond with a diner salt shaker in negative space between two fingertips,
 * and a salt cube falling below (design canvas, "Logo · claw"). Drawn in an `on-*` token color.
 */
export function Mark({
  size = 16,
  colorToken = '--color-on-glass',
}: {
  size?: number;
  colorToken?: string;
}) {
  const color = useCSSVariable(colorToken) as string | undefined;
  return (
    <Svg width={size} height={size} viewBox="5 5 90 90">
      <Path
        d="M33 78 L5 50 L50 5 L95 50 L67 78 A5.39 5.39 0 0 1 63 68 L59 46 L60 46 L60 39 L60.5 39 Q62 39 62 37.5 L62 34.5 C62 30.4 58.5 30 50 30 C41.5 30 38 30.4 38 34.5 L38 37.5 Q38 39 39.5 39 L40 39 L40 46 L41 46 L37 68 A5.39 5.39 0 0 1 33 78 Z"
        fill={color}
      />
      <Rect x={45.5} y={83.6} width={9} height={9} fill={color} transform="rotate(45 50 88.1)" />
    </Svg>
  );
}
