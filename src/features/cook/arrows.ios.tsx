import { Button, Host, HStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  buttonStyle,
  contentShape,
  disabled,
  font,
  frame,
  glassEffect,
  labelStyle,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useCSSVariable } from 'uniwind';

import { haptic } from '@/ui';

import { ARROWS, SAYS, type ArrowsProps } from './arrows-types';

/** Back and forward in one glass shape, as Mail has them for the message before and after. */
export function Arrows({ canBack, canForward, onBack, onForward }: ArrowsProps) {
  const fill = useCSSVariable('--color-secondary') as string;
  const arrow = (
    symbol: 'chevron.left' | 'chevron.right',
    says: string,
    can: boolean,
    go: () => void,
  ) => (
    <Button
      systemImage={symbol}
      label={says}
      onPress={() => {
        haptic('select');
        go();
      }}
      modifiers={[
        labelStyle('iconOnly'),
        font({ size: 18, weight: 'medium' }),
        frame({ width: ARROWS.width / 2, height: ARROWS.height }),
        contentShape(shapes.rectangle()),
        buttonStyle('plain'),
        disabled(!can),
        accessibilityLabel(says),
      ]}
    />
  );
  return (
    <Host ignoreSafeArea="all" colorScheme="dark" style={ARROWS}>
      <HStack
        spacing={0}
        modifiers={[
          isLiquidGlassAvailable()
            ? glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'capsule' })
            : background(fill, shapes.capsule()),
        ]}>
        {arrow('chevron.left', SAYS.back, canBack, onBack)}
        {arrow('chevron.right', SAYS.forward, canForward, onForward)}
      </HStack>
    </Host>
  );
}
