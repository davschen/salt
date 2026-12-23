import { Ellipsis } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './icon';
import { IconButton } from './icon-button';
import { MenuList } from './menu-list';
import type { MenuProps } from './menu-types';

export type { MenuItem, MenuProps } from './menu-types';

/**
 * Android and web: a ⋯ button that opens a small menu pinned to the right edge, under the button.
 * iOS uses the system menu (`menu.ios.tsx`).
 */
export function Menu({ items, top = 52, variant = 'secondary', label = 'More' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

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
      <MenuList items={items} open={open} top={insets.top + top} onClose={() => setOpen(false)} />
    </>
  );
}
