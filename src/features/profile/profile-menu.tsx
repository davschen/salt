import { Ellipsis, Pencil, Share as ShareIcon, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, Text } from '@/ui';

/** Top offset of the ⋯ button inside the profile (matches the screen's header padding). */
const BUTTON_TOP = 8;
const BUTTON_SIZE = 36;

/** The ⋯ button at the top of Profile and its menu: Edit profile, Share profile. */
export function ProfileMenu({ onEdit, onShare }: { onEdit: () => void; onShare: () => void }) {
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
        label="More"
        variant="secondary"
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
          style={{ top: insets.top + BUTTON_TOP + BUTTON_SIZE + 8 }}>
          <Item icon={Pencil} label="Edit profile" onPress={pick(onEdit)} />
          <View className="mx-4 h-px bg-surface-subtle" />
          <Item icon={ShareIcon} label="Share profile" onPress={pick(onShare)} />
        </View>
      </Modal>
    </>
  );
}

function Item({ icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="menuitem"
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-3.5 px-4">
      <Icon icon={icon} size={20} />
      <Text>{label}</Text>
    </Pressable>
  );
}
