import { Ellipsis } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './icon';
import { IconButton } from './icon-button';
import type { MenuProps } from './menu-types';
import { Text } from './text';

export type { MenuItem, MenuProps } from './menu-types';

/**
 * Android and web: a ⋯ button that opens a small menu pinned to the right edge, under the button.
 * iOS uses the system menu (`menu.ios.tsx`).
 */
export function Menu({ items, top = 52, variant = 'secondary', label = 'More' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const pick = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      {variant === 'rail' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(true)}
          className="h-11 w-11 items-center justify-center">
          <Icon icon={Ellipsis} size={28} shadow />
        </Pressable>
      ) : (
        <IconButton
          icon={Ellipsis}
          label={label}
          variant={variant === 'native' ? 'secondary' : variant}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(true)}
        />
      )}
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityLabel="Close menu"
          className="flex-1"
          onPress={() => setOpen(false)}
        />
        <View
          accessibilityRole="menu"
          className="absolute right-5 min-w-52 rounded-lg border border-surface-subtle bg-surface py-1 shadow-float"
          style={{ top: insets.top + top }}>
          {items.map((item, i) => (
            <Fragment key={item.label}>
              {i > 0 ? <View className="mx-4 h-px bg-surface-subtle" /> : null}
              <Pressable
                accessibilityRole="menuitem"
                onPress={pick(item.onPress)}
                className="min-h-12 flex-row items-center gap-3.5 px-4">
                <Icon icon={item.icon} size={20} tone={item.tone} />
                <Text tone={item.tone}>{item.label}</Text>
              </Pressable>
            </Fragment>
          ))}
        </View>
      </Modal>
    </>
  );
}
