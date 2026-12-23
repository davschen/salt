import { Button, Host } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
} from '@expo/ui/swift-ui/modifiers';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ComponentProps } from 'react';

import { haptic } from '../haptics';
import type { NativeIconButtonProps } from './native-icon-button-types';

export type { NativeIconButtonProps } from './native-icon-button-types';

/** iOS: the system's round icon button (Liquid Glass on iOS 26, bordered before). */
export function NativeIconButton({
  symbol,
  label,
  onPress,
  dark,
  haptic: feel = 'tap',
}: NativeIconButtonProps) {
  return (
    <Host ignoreSafeArea="all" matchContents colorScheme={dark ? 'dark' : undefined}>
      <Button
        systemImage={symbol as ComponentProps<typeof Button>['systemImage']}
        label={label}
        onPress={() => {
          haptic(feel);
          onPress();
        }}
        modifiers={[
          buttonStyle(isLiquidGlassAvailable() ? 'glass' : 'bordered'),
          buttonBorderShape('circle'),
          labelStyle('iconOnly'),
          controlSize('large'),
          accessibilityLabel(label),
        ]}
      />
    </Host>
  );
}
