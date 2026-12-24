import { View } from 'react-native';

/**
 * Divider: always the full width of its container (no inset), except between options inside one
 * group, where `inset` lines it up with the option text, and between a sheet's rows (design system).
 */
export type DividerProps = {
  strength?: 'subtle' | 'strong';
  on?: 'background' | 'surface' | 'secondary';
  /** Only for options inside one group (Free / Paid). Left inset in points. */
  inset?: number;
  /** Between the rows of a sheet: subtle, and 20 in from both sides. */
  rows?: boolean;
};

const FILL = {
  background: { subtle: 'bg-background-subtle', strong: 'bg-background-strong' },
  surface: { subtle: 'bg-surface-subtle', strong: 'bg-surface-strong' },
  secondary: { subtle: 'bg-secondary-subtle', strong: 'bg-secondary-strong' },
} as const;

export function Divider({
  rows = false,
  strength = rows ? 'subtle' : 'strong',
  on = 'background',
  inset,
}: DividerProps) {
  return (
    <View
      className={`h-px ${FILL[on][strength]} ${rows ? 'mx-5' : ''}`}
      style={inset ? { marginLeft: inset } : null}
    />
  );
}
