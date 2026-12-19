import { Button, Host, Image, Label, Menu as NativeMenu, RNHostView } from '@expo/ui/swift-ui';
import { accessibilityLabel, frame, renderingMode, resizable } from '@expo/ui/swift-ui/modifiers';
import { useAssets } from 'expo-asset';
import { Ellipsis } from 'lucide-react-native';
import { View } from 'react-native';

import { IconButton } from './icon-button';
import type { MenuProps } from './menu-types';

export type { MenuItem, MenuProps } from './menu-types';

/**
 * iOS: a ⋯ button that opens the system menu (UIMenu), with our icons as template images the
 * system tints (red for `danger`). The system draws the menu's text in its own font; apps can't
 * change it.
 */
export function Menu({ items, variant = 'secondary', label = 'More' }: MenuProps) {
  const [assets] = useAssets(items.map((i) => i.image));
  return (
    <Host matchContents>
      <NativeMenu
        modifiers={[accessibilityLabel(label)]}
        label={
          <RNHostView matchContents>
            {/* Drawn only: the system menu takes the tap. */}
            <View pointerEvents="none">
              <IconButton icon={Ellipsis} label={label} variant={variant} />
            </View>
          </RNHostView>
        }>
        {items.map((item, i) => {
          const uri = assets?.[i]?.localUri ?? undefined;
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
