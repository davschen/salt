import { useState } from 'react';
import type { GestureResponderEvent } from 'react-native';

/** How far a button shrinks while it's held (design system section 8, pressed). */
export const PRESSED_SCALE = 0.97;

/**
 * Tracks whether a button is held, keeping any press-in and press-out handlers the caller gave.
 * Pressed (design system section 8): the button shrinks to 97% and a 10% scrim covers its fill.
 */
export function usePressed(handlers: {
  onPressIn?: ((e: GestureResponderEvent) => void) | null;
  onPressOut?: ((e: GestureResponderEvent) => void) | null;
}) {
  const [pressed, setPressed] = useState(false);
  return {
    pressed,
    onPressIn: (e: GestureResponderEvent) => {
      setPressed(true);
      handlers.onPressIn?.(e);
    },
    onPressOut: (e: GestureResponderEvent) => {
      setPressed(false);
      handlers.onPressOut?.(e);
    },
  };
}
