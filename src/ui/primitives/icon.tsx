import type { LucideIcon } from 'lucide-react-native';
import { useCSSVariable } from 'uniwind';

import type { TextTone } from './text';

/**
 * The four icon sizes (design system section 11). Every icon is drawn on a 24 grid with a
 * 1.5 stroke, so the stroke scales with the size: 16 → 1px, 20 → 1.25, 24 → 1.5, 28 → 1.75.
 */
export type IconSize = 16 | 20 | 24 | 28;

const STROKE = 1.5;

const TONE_VAR: Record<TextTone, string> = {
  text: '--color-text',
  muted: '--color-text-muted',
  subtle: '--color-text-subtle',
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
};

export function Icon({ icon: Glyph, size = 20, tone = 'text', filled = false }: IconProps) {
  const color = useCSSVariable(TONE_VAR[tone]) as string | undefined;
  return (
    <Glyph
      size={size}
      color={color}
      strokeWidth={STROKE}
      fill={filled ? color : 'none'}
      fillOpacity={filled === 'tint' ? 0.12 : 1}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
