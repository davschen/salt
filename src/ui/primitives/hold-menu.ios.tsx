import { Link } from 'expo-router';
import type { ComponentProps } from 'react';

import type { HoldMenuProps } from './hold-menu-types';

export type { HoldMenuProps } from './hold-menu-types';

type SymbolName = ComponentProps<typeof Link.MenuAction>['icon'];

/**
 * iOS: press and hold for the system's menu, on our own view. It comes with the router's link, whose
 * going somewhere we leave to `onPress`.
 */
export function HoldMenu({ items, onPress, children }: HoldMenuProps) {
  return (
    <Link
      href="/"
      asChild
      onPress={(e) => {
        e.preventDefault();
        onPress();
      }}>
      <Link.Trigger>{children}</Link.Trigger>
      <Link.Menu>
        {items.map((item) => (
          <Link.MenuAction
            key={item.label}
            icon={item.symbol as SymbolName}
            destructive={item.tone === 'danger'}
            onPress={item.onPress}>
            {item.label}
          </Link.MenuAction>
        ))}
      </Link.Menu>
    </Link>
  );
}
