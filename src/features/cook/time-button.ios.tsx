import { Button, Host, Popover, RNHostView, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  environment,
  font,
  monospacedDigit,
  padding,
  preferredColorScheme,
} from '@expo/ui/swift-ui/modifiers';
import DateTimePicker from '@react-native-community/datetimepicker';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useState } from 'react';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { haptic } from '@/ui';

import { QUARTER, type TimeButtonProps } from './time-button-types';

/** As large as Apple's own, in a popover. */
const SIZE = { date: { width: 320, height: 340 }, time: { width: 220, height: 200 } };

/**
 * A day or a time you can change: iPhone's glass button, which turns into the popover with Apple's calendar or
 * wheels. Those are `datetimepicker`'s, since SwiftUI's know no quarter hours. It's all dark, as cook mode is,
 * whatever the phone's own mode: the popover doesn't take that from the page it opens over.
 */
export function TimeButton({ mode, label, says, at, first, last, onPick }: TimeButtonProps) {
  const action = useCSSVariable('--color-action') as string;
  const [open, setOpen] = useState(false);
  return (
    <Host ignoreSafeArea="all" matchContents colorScheme="dark">
      <Popover isPresented={open} onIsPresentedChange={setOpen} arrowEdge="none">
        <Popover.Trigger>
          <Button
            label={says}
            onPress={() => {
              haptic('select');
              setOpen(true);
            }}
            modifiers={[
              buttonStyle(isLiquidGlassAvailable() ? 'glass' : 'bordered'),
              buttonBorderShape('capsule'),
              controlSize('regular'),
              font({ size: 14, weight: 'medium' }),
              monospacedDigit(),
              accessibilityLabel(`${label}, ${says}`),
            ]}
          />
        </Popover.Trigger>
        <Popover.Content>
          <VStack
            modifiers={[
              padding({ all: 12 }),
              environment('colorScheme', 'dark'),
              preferredColorScheme('dark'),
            ]}>
            <RNHostView matchContents>
              <View style={SIZE[mode]}>
                <DateTimePicker
                  mode={mode}
                  display={mode === 'date' ? 'inline' : 'spinner'}
                  accessibilityLabel={label}
                  value={new Date(at)}
                  minimumDate={new Date(first)}
                  maximumDate={new Date(last)}
                  minuteInterval={QUARTER}
                  themeVariant="dark"
                  accentColor={action}
                  style={SIZE[mode]}
                  onValueChange={(_, date) => {
                    if (date.getTime() !== at) onPick(date.getTime());
                  }}
                />
              </View>
            </RNHostView>
          </VStack>
        </Popover.Content>
      </Popover>
    </Host>
  );
}
