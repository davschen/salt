import type { LucideIcon } from 'lucide-react-native';

export type NativeIconButtonProps = {
  /** SF Symbol drawn on iOS. */
  symbol: string;
  /** The same glyph from our icon set, for Android and web. */
  icon: LucideIcon;
  /** Required: there is no visible label. */
  label: string;
  onPress: () => void;
  /** On video (always-dark scope): the system draws its glass dark too. */
  dark?: boolean;
};
