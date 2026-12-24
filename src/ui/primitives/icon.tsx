import type { LucideIcon } from 'lucide-react-native';
import { Platform, View, type ViewStyle } from 'react-native';
import { useCSSVariable } from 'uniwind';

import type { TextTone } from './text';

/**
 * The icon sizes (design system section 11); 12 only beside small text,
 * where the line is 2 to stay 1 point thick. Every icon is drawn on a 24 grid with a
 * 1.5 stroke, so the stroke scales with the size: 16 → 1px, 20 → 1.25, 24 → 1.5, 28 → 1.75.
 */
export type IconSize = 12 | 16 | 20 | 24 | 28;

const STROKE = 1.5;

/** Each text tone's color token, for things drawn in a tone's color (icons, spinners). */
export const TONE_VAR: Record<TextTone, string> = {
  text: '--color-text',
  muted: '--color-text-muted',
  subtle: '--color-text-subtle',
  danger: '--color-danger',
  like: '--color-like',
  subscriber: '--color-subscriber',
  'on-action': '--color-on-action',
  'on-secondary': '--color-on-secondary',
  'on-glass': '--color-on-glass',
  'on-glass-dark': '--color-on-glass-dark',
};

export type IconProps = {
  icon: LucideIcon;
  size?: IconSize;
  tone?: TextTone;
  /**
   * Selected or on state: fill the shape instead of thickening the stroke. `true` fills solid
   * (a liked heart); 'tint' fills at 12% (the selected tab).
   */
  filled?: boolean | 'tint';
  /** A soft shadow that follows the glyph, for bare icons on video (the side rail). */
  shadow?: boolean;
};

/**
 * Glyph shadow in the scrim color: iOS shadows follow the drawn shape when the view has no fill;
 * Android and web use a drop-shadow filter.
 */
function glyphShadow(color: string): ViewStyle {
  return Platform.select<ViewStyle>({
    // The color comes from the scrim token; iOS has no other way to shadow a glyph's shape.
    ios: {
      // eslint-disable-next-line no-restricted-syntax
      shadowColor: color,
      shadowOpacity: 0.5,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    },
    default: {
      filter: [
        { dropShadow: { offsetX: 0, offsetY: 2, standardDeviation: 8, color: `${color}80` } },
      ],
    },
  });
}

export function Icon({
  icon: Glyph,
  size = 20,
  tone = 'text',
  filled = false,
  shadow = false,
}: IconProps) {
  const color = useCSSVariable(TONE_VAR[tone]) as string | undefined;
  const scrim = useCSSVariable('--color-scrim') as string;
  const glyph = (
    <Glyph
      size={size}
      color={color}
      strokeWidth={size === 12 ? 2 : STROKE}
      fill={filled ? color : 'none'}
      fillOpacity={filled === 'tint' ? 0.12 : 1}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
  return shadow ? <View style={glyphShadow(scrim)}>{glyph}</View> : glyph;
}
