import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { forwardRef } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/** Lucide's camera, open at its top right corner for a plus: add a photo. Lucide has none. */
export const CameraPlusGlyph = forwardRef<Svg, LucideProps>(function CameraPlus(
  { size = 24, color = 'currentColor', strokeWidth = 2, ...rest },
  ref,
) {
  const line = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M13 4h-2.996a2 2 0 0 0-1.76 1.048l-.488.904A2 2 0 0 1 5.997 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6"
        {...line}
      />
      <Path d="M19 2v6M16 5h6" {...line} />
      <Circle cx="12" cy="13" r="3" {...line} />
    </Svg>
  );
}) as unknown as LucideIcon;
