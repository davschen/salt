import { IconButton } from './icon-button';
import type { NativeIconButtonProps } from './native-icon-button-types';

export type { NativeIconButtonProps } from './native-icon-button-types';

/** Android and web: our round secondary icon button. iOS draws the system's (`.ios.tsx`). */
export function NativeIconButton({ icon, label, onPress, haptic }: NativeIconButtonProps) {
  return (
    <IconButton icon={icon} label={label} variant="secondary" haptic={haptic} onPress={onPress} />
  );
}
