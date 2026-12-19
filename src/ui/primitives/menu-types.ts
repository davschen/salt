import type { LucideIcon } from 'lucide-react-native';

import type { IconButtonVariant } from './icon-button';

export type MenuItem = {
  icon: LucideIcon;
  /**
   * The same icon as a template PNG (`assets/menu/`, made by `scripts/menu-icons.mjs`), for the
   * native iOS menu, which can't draw our SVG icons. `require('…/assets/menu/pencil.png')`.
   */
  image: number;
  label: string;
  onPress: () => void;
  /** `danger` for actions that destroy something (delete). */
  tone?: 'danger';
};

export type MenuProps = {
  items: MenuItem[];
  /** Android and web only: how far below the top safe-area edge the menu opens (default 52). */
  top?: number;
  /**
   * How the ⋯ looks: `secondary` (or `plain`, `glass`) like IconButton, or `rail`, a bare 28
   * glyph in a 44 target with a shadow, for the side rail over video.
   */
  variant?: IconButtonVariant | 'rail';
  label?: string;
};
