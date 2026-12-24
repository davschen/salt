import { Button, Host, Image, Menu as NativeMenu } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  tint,
  labelStyle,
  clipShape,
  contentShape,
  foregroundStyle,
  frame,
  renderingMode,
  resizable,
  shadow,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { Asset } from 'expo-asset';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type ComponentProps } from 'react';
import { Image as Picture, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import type { MenuProps } from './menu-types';

export type { MenuItem, MenuProps } from './menu-types';

const ELLIPSIS = require('../../../assets/menu/ellipsis.png') as number;
/** The dots, once their picture is on the phone; loaded once for the whole app. */
let dots: string | null = null;
let loading: Promise<string | null> | undefined;
const loadDots = () =>
  (loading ??= Asset.fromModule(ELLIPSIS)
    .downloadAsync()
    .then(({ localUri }) => (dots = localUri))
    .catch(() => null));

function useDots() {
  const [uri, setUri] = useState(dots);
  useEffect(() => {
    if (!uri) void loadDots().then(setUri);
  }, [uri]);
  return uri;
}

/** The system's large round button (glass on iOS 26). */
const NATIVE_SIZE = 48;
/**
 * Without this, iOS moves the button down inside its box by the screen's safe area (up to 59)
 * whenever the screen comes back or redraws: every ⋯ on it dropped at once.
 */
const STILL = { ignoreSafeArea: 'all', alignment: 'center' } as const;

/**
 * iOS: a ⋯ button that opens the system menu (UIMenu), with SF Symbols sized to the text (red
 * for `danger`, like its label). The ⋯ itself is drawn natively too, so the system menu gets
 * the tap. The system draws the menu's text in its own font; apps can't change it.
 */

export function Menu({
  items,
  variant = 'secondary',
  label = 'More',
  glass = false,
  still = false,
}: MenuProps) {
  const dot = useDots();
  const text = useCSSVariable('--color-text') as string;
  const onSecondary = useCSSVariable('--color-on-secondary') as string;
  const secondary = useCSSVariable('--color-secondary') as string;
  const scrim = useCSSVariable('--color-scrim') as string;
  const rail = variant === 'rail';
  // Only `secondary` draws a filled circle; `plain` and `rail` are the bare glyph.
  const filled = variant === 'secondary';

  const target = rail ? 44 : 36;
  if (still && rail)
    return (
      <View className="size-11 items-center justify-center">
        <Picture source={ELLIPSIS} tintColor={text} style={{ width: 28, height: 28 }} />
      </View>
    );
  const drawn = [
    foregroundStyle(filled ? onSecondary : text),
    frame({ width: rail ? 28 : 20, height: rail ? 28 : 20 }),
    // The same shadow as the rail's other icons (Icon `shadow`): scrim, radius 8, 2 down, half strength.
    ...(rail ? [shadow({ radius: 8, y: 2, color: `${scrim}80` })] : []),
    // The whole target takes the tap, not just the dots.
    frame({ width: target, height: target }),
    ...(filled ? [background(secondary), clipShape('circle')] : []),
    contentShape(shapes.rectangle()),
  ];
  // Until the picture is there, the system's own dots: never the label in their place.
  const glyph = dot ? (
    <Image uiImage={dot} modifiers={[resizable(), renderingMode('template'), ...drawn]} />
  ) : (
    <Image systemName="ellipsis" size={rail ? 24 : 17} modifiers={drawn} />
  );

  const options = items.map((item) => (
    <Button
      key={item.label}
      role={item.tone === 'danger' ? 'destructive' : 'default'}
      systemImage={item.symbol as ComponentProps<typeof Button>['systemImage']}
      label={item.label}
      onPress={item.onPress}
    />
  ));

  // The system's own round button with the ellipsis symbol (glass on iOS 26).
  // A fixed 48 square: left to size itself, the native button reported a much wider frame and
  // sat centred in it, away from where it was placed.
  if (variant === 'native')
    return (
      <Host {...STILL} style={{ width: NATIVE_SIZE, height: NATIVE_SIZE }}>
        <NativeMenu
          label={label}
          systemImage="ellipsis"
          modifiers={[
            buttonStyle(glass && isLiquidGlassAvailable() ? 'glass' : 'bordered'),
            buttonBorderShape('circle'),
            labelStyle('iconOnly'),
            controlSize('large'),
            // Our text colour, not the system blue.
            tint(text),
            accessibilityLabel(label),
          ]}>
          {options}
        </NativeMenu>
      </Host>
    );

  return (
    <Host {...STILL} style={{ width: target, height: target }}>
      <NativeMenu modifiers={[accessibilityLabel(label)]} label={glyph}>
        {options}
      </NativeMenu>
    </Host>
  );
}
