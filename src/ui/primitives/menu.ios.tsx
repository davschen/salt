import { Button, Host, Image, Label, Menu as NativeMenu } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  clipShape,
  contentShape,
  foregroundStyle,
  frame,
  renderingMode,
  resizable,
  shadow,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { useAssets } from 'expo-asset';
import { useCSSVariable } from 'uniwind';

import type { MenuProps } from './menu-types';

export type { MenuItem, MenuProps } from './menu-types';

const ELLIPSIS = require('../../../assets/menu/ellipsis.png') as number;

/**
 * iOS: a ⋯ button that opens the system menu (UIMenu), with our icons as template images the
 * system tints (red for `danger`). The ⋯ itself is drawn natively too, so the system menu gets
 * the tap. The system draws the menu's text in its own font; apps can't change it.
 */
export function Menu({ items, variant = 'secondary', label = 'More' }: MenuProps) {
  const [assets] = useAssets([ELLIPSIS, ...items.map((i) => i.image)]);
  const text = useCSSVariable('--color-text') as string;
  const onSecondary = useCSSVariable('--color-on-secondary') as string;
  const secondary = useCSSVariable('--color-secondary') as string;
  const scrim = useCSSVariable('--color-scrim') as string;
  const dot = assets?.[0]?.localUri ?? undefined;
  const rail = variant === 'rail';
  // Only `secondary` draws a filled circle; `plain` and `rail` are the bare glyph.
  const filled = variant === 'secondary';

  const glyph = dot ? (
    <Image
      uiImage={dot}
      modifiers={[
        resizable(),
        renderingMode('template'),
        foregroundStyle(filled ? onSecondary : text),
        frame({ width: rail ? 28 : 20, height: rail ? 28 : 20 }),
        // The same shadow as the rail's other icons (Icon `shadow`): scrim, radius 8, 2 down, half strength.
        ...(rail ? [shadow({ radius: 8, y: 2, color: `${scrim}80` })] : []),
        // The whole target takes the tap, not just the dots.
        frame({ width: rail ? 44 : 36, height: rail ? 44 : 36 }),
        ...(filled ? [background(secondary), clipShape('circle')] : []),
        contentShape(shapes.rectangle()),
      ]}
    />
  ) : undefined;

  return (
    <Host matchContents>
      <NativeMenu modifiers={[accessibilityLabel(label)]} label={glyph ?? label}>
        {items.map((item, i) => {
          const uri = assets?.[i + 1]?.localUri ?? undefined;
          return (
            <Button
              key={item.label}
              role={item.tone === 'danger' ? 'destructive' : 'default'}
              onPress={item.onPress}>
              <Label
                title={item.label}
                icon={
                  uri ? (
                    <Image
                      uiImage={uri}
                      modifiers={[
                        resizable(),
                        renderingMode('template'),
                        frame({ width: 20, height: 20 }),
                      ]}
                    />
                  ) : undefined
                }
              />
            </Button>
          );
        })}
      </NativeMenu>
    </Host>
  );
}
