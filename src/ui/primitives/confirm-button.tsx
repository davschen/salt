import { useEffect, useState } from 'react';

import { Button, type ButtonProps } from './button';

/**
 * A button for actions that are hard to undo (sign out, cancel a subscription): the first tap
 * asks, a second tap within a few seconds acts. Same look as any Button; no dialog.
 */
export type ConfirmButtonProps = Omit<ButtonProps, 'onPress'> & {
  /** What the button says while waiting for the second tap, e.g. "Tap again to sign out". */
  confirmLabel: string;
  onConfirm: () => void;
};

const WINDOW_MS = 4000;

export function ConfirmButton({ label, confirmLabel, onConfirm, ...rest }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const id = setTimeout(() => setAsking(false), WINDOW_MS);
    return () => clearTimeout(id);
  }, [asking]);
  return (
    <Button
      {...rest}
      label={asking ? confirmLabel : label}
      accessibilityHint={asking ? undefined : 'Asks you to tap again to confirm'}
      onPress={() => (asking ? onConfirm() : setAsking(true))}
    />
  );
}
