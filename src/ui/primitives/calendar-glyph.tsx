import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { forwardRef } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** The page as drawn by a 2-wide stroke around (3.5, 5, 17, 15.5, r 3), filled solid. */
const PAGE =
  'M6.5 4H17.5A4 4 0 0 1 21.5 8V17.5A4 4 0 0 1 17.5 21.5H6.5A4 4 0 0 1 2.5 17.5V8A4 4 0 0 1 6.5 4Z';
/** The header line, 2 tall. */
const HEADER = 'M2.5 9H21.5V11H2.5Z';
/** The check, 2 wide (M9.25 15.25 l2 2 l3.75 -4.25 stroked). */
const CHECK = 'M8.54 15.96L11.3 18.71L15.75 13.66L14.25 12.34L11.2 15.79L9.96 14.54Z';

/**
 * Calendar glyphs, drawn like a Lucide icon (24 grid) so `Icon` can size and tint it.
 * Outline: a calendar with a plus (add to your calendar). Filled (`Icon filled`): a solid
 * calendar with its header line and a check cut out (it's on your calendar), so it reads on
 * video and on any fill.
 */
type GlyphProps = LucideProps & { mark: 'add' | 'page' };

const Glyph = forwardRef<Svg, GlyphProps>(function CalendarGlyph(
  { mark, size = 24, color = 'currentColor', strokeWidth = 2, fill = 'none', ...rest },
  ref,
) {
  const solid = fill !== 'none';
  const line = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" {...rest}>
      {solid ? (
        // One even-odd shape: the page with the header line (and check) as holes, so what's
        // behind shows through on any fill or video. (SVG masks don't draw on the web.)
        <Path
          d={mark === 'add' ? `${PAGE}${HEADER}${CHECK}` : `${PAGE}${HEADER}`}
          fill={color}
          fillRule="evenodd"
        />
      ) : (
        <>
          <Rect x="3.5" y="5" width="17" height="15.5" rx="3" {...line} />
          <Path d={mark === 'add' ? 'M3.5 10h17M12 12.75v5M9.5 15.25h5' : 'M3.5 10h17'} {...line} />
        </>
      )}
      <Path d="M8.5 3v4M15.5 3v4" {...line} />
    </Svg>
  );
});

export const CalendarGlyph = forwardRef<Svg, LucideProps>(function CalendarAdd(props, ref) {
  return <Glyph ref={ref} mark="add" {...props} />;
}) as unknown as LucideIcon;

/** The Calendar tab's glyph: a plain calendar page; filled, a solid page with its header line cut out. */
export const CalendarPageGlyph = forwardRef<Svg, LucideProps>(function CalendarPage(props, ref) {
  return <Glyph ref={ref} mark="page" {...props} />;
}) as unknown as LucideIcon;
