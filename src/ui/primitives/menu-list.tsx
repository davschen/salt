import { Fragment } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { useFloatShadow } from './floating';
import { Icon } from './icon';
import type { MenuItem } from './menu-types';
import { Text } from './text';

/** Android and web: a menu's items, in a small card at the right edge. iOS shows the system's. */
export function MenuList({
  items,
  open,
  top,
  onClose,
}: {
  items: MenuItem[];
  open: boolean;
  /** From the top of the screen. */
  top: number;
  onClose: () => void;
}) {
  const shadow = useFloatShadow();
  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close menu" className="flex-1" onPress={onClose} />
      <View
        accessibilityRole="menu"
        className="absolute right-5 min-w-52 rounded-lg border border-surface-subtle bg-surface py-1"
        style={[{ top }, shadow]}>
        {items.map((item, i) => (
          <Fragment key={item.label}>
            {i > 0 ? <View className="mx-4 h-px bg-surface-subtle" /> : null}
            <Pressable
              accessibilityRole="menuitem"
              onPress={() => {
                onClose();
                item.onPress();
              }}
              className="min-h-12 flex-row items-center gap-3.5 px-4">
              <Icon icon={item.icon} size={20} tone={item.tone} />
              <Text tone={item.tone}>{item.label}</Text>
            </Pressable>
          </Fragment>
        ))}
      </View>
    </Modal>
  );
}
