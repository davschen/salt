import { Host, Image, Menu, Picker, Text } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  contentShape,
  foregroundStyle,
  frame,
  pickerStyle,
  shapes,
  tag,
} from '@expo/ui/swift-ui/modifiers';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { haptic } from '../haptics';
import type { SegmentedProps } from './segmented-types';
import { Chosen, SegmentedPills } from './segmented-pills';

export type { SegmentedProps } from './segmented-types';

/** iOS: our pill tabs; with `look="menu"`, the system's pop-up menu. */
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  return props.look === 'menu' ? <PopUp {...props} /> : <SegmentedPills {...props} />;
}

/**
 * What you see closed is ours: the system's own label has margins, a size and a colour that don't
 * line up with the rows around it. Over it lies an invisible one, which opens the system's menu.
 */
function PopUp<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const scrim = useCSSVariable('--color-scrim') as string;
  const chosen = options.find((o) => o.value === value) ?? options[0];
  return (
    <View
      className="min-h-11 justify-center"
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }>
      <View accessibilityElementsHidden>
        <Chosen label={chosen.label} />
      </View>
      {size.width ? (
        <Host ignoreSafeArea="all" style={[StyleSheet.absoluteFill, size]}>
          <Menu
            modifiers={[accessibilityLabel(`${label}, ${chosen.label}`)]}
            label={
              <Image
                systemName="chevron.up.chevron.down"
                modifiers={[
                  foregroundStyle(`${scrim}00`),
                  frame(size),
                  contentShape(shapes.rectangle()),
                ]}
              />
            }>
            <Picker
              selection={value}
              onSelectionChange={(v) => {
                haptic('select');
                onChange(v as T);
              }}
              modifiers={[pickerStyle('inline')]}>
              {options.map((o) => (
                <Text key={o.value} modifiers={[tag(o.value)]}>
                  {o.label}
                </Text>
              ))}
            </Picker>
          </Menu>
        </Host>
      ) : null}
    </View>
  );
}
