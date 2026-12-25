import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type Where = 'browsing' | 'cooking';

/**
 * Whether videos are silent (design system section 10). `browsing`: what plays by itself (Home, an overview's
 * intro, a new recipe), one setting for all of it, silent again when the app is closed. `cooking`: cook mode's
 * own, kept on the phone.
 */
export const useSound = create<Record<Where, boolean>>()(
  persist(() => ({ browsing: true, cooking: false }) as Record<Where, boolean>, {
    name: 'salt.sound',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ cooking }) => ({ cooking }) as Record<Where, boolean>,
  }),
);

/** Silent or not there, and the switch. */
export function useMuted(where: Where) {
  const muted = useSound((s) => s[where]);
  return [muted, () => useSound.setState((s) => ({ [where]: !s[where] }))] as const;
}
