import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { forwardRef } from 'react';
import Svg, { Path } from 'react-native-svg';

/** A disc, and its hands as one hole, so what's behind shows through on any fill. */
const DISC = 'M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5Z';
const HANDS = 'M10.8 6H13.2V11.3L17 13.5L15.8 15.6L10.8 12.7Z';

/** A small clock beside a length of time, solid with its hands cut out (lucide's filled is a dot). */
export const ClockGlyph = forwardRef<Svg, LucideProps>(function ClockGlyph(
  { size = 24, color = 'currentColor', strokeWidth: _s, fill: _f, ...rest },
  ref,
) {
  return (
    <Svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path d={`${DISC}${HANDS}`} fill={color} fillRule="evenodd" />
    </Svg>
  );
}) as unknown as LucideIcon;
