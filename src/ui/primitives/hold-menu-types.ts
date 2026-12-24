import type { ReactElement } from 'react';
import type { PressableProps } from 'react-native';

import type { MenuItem } from './menu-types';

export type HoldMenuProps = {
  items: MenuItem[];
  /** A tap. */
  onPress: () => void;
  /** The one thing you tap or hold: a Pressable. */
  children: ReactElement<PressableProps>;
};
