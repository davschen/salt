import { Ellipsis, type LucideIcon } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './icon';
import { IconButton, type IconButtonVariant } from './icon-button';
import { Text } from './text';

export type MenuItem = {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  /** `danger` for actions that destroy something (delete). */
  tone?: 'danger';
};

export type MenuProps = {
  items: MenuItem[];
  /** How far below the top safe-area edge the menu opens (under its ⋯ button). */
  top: number;
  variant?: IconButtonVariant;
  label?: string;
};

/** A ⋯ button that opens a small menu pinned to the right edge, under the button. */
export function Menu({ items, top, variant = 'secondary', label = 'More' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const pick = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      <IconButton
        icon={Ellipsis}
        label={label}
        variant={variant}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
      />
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
