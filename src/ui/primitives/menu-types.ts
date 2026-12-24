import type { LucideIcon } from 'lucide-react-native';

import type { IconButtonVariant } from './icon-button';

export type MenuItem = {
  icon: LucideIcon;
  /**
   * The iOS menu's icon: the SF Symbol closest to `icon` (pencil, trash, square.and.arrow.up).
   * iOS menus size custom images by their pixels, not the text, so our own icons came out too
   * big; symbols match the text size and turn red on destructive items.
   */
  symbol: string;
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
   * How the ⋯ looks: `secondary` (or `plain`, `glass`) like IconButton; `rail`, a bare 28
   * glyph in a 44 target with a shadow, for the side rail over video; or `native`, the system's
   * own round button (secondary elsewhere).
   */
  variant?: IconButtonVariant | 'rail' | 'native';
  /**
   * `native` only: Liquid Glass (iOS 26). For floating controls; inside scrolling content the
   * glass stayed put instead of moving with the page, so the default there is the system's
   * bordered style.
   */
  glass?: boolean;
  /** Only how it looks, with nothing of iPhone's in it: for a copy that moves (`rail` on iOS). */
  still?: boolean;
  label?: string;
};
