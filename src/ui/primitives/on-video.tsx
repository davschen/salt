import type { ReactNode } from 'react';
import { ScopedTheme } from 'uniwind';

/**
 * Everything on top of video uses the dark token set, whatever the app's theme (design system
 * sections 8 and 10). Wrap a full-screen video screen in this.
 */
export function OnVideo({ children }: { children: ReactNode }) {
  return <ScopedTheme theme="dark">{children}</ScopedTheme>;
}
