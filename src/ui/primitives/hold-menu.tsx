import { cloneElement, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { haptic } from '../haptics';
import type { HoldMenuProps } from './hold-menu-types';
import { MenuList } from './menu-list';

export type { HoldMenuProps } from './hold-menu-types';

/** Android and web: press and hold for the same menu a ⋯ opens. */
export function HoldMenu({ items, onPress, children }: HoldMenuProps) {
  const { height } = useWindowDimensions();
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      {cloneElement(children, {
        onPress,
        onLongPress: (e) => {
          haptic('select');
          setAt(Math.min(e.nativeEvent.pageY ?? 0, height - items.length * 48 - 60));
        },
      })}
      <MenuList items={items} open={at !== null} top={at ?? 0} onClose={() => setAt(null)} />
    </>
  );
}
