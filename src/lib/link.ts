import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { errorText, logEvent, useMe } from '@/data';
import { haptic, toast } from '@/ui';

export const SITE = 'cookwithsalt.com';

/**
 * Whether everybody's pages are on the web. Until then nobody but the owner sees their link: one that leads nowhere
 * is worse than none. Goes on together with `private.page_open` in the database.
 */
const OPEN: boolean = false;
const shows = (me: { link: string; owner: boolean }) => Boolean(me.link) && (OPEN || me.owner);

/** Your page's address as you'd say it, "cookwithsalt.com/maria", or null. */
export const useMyPage = () => useMe((m) => (shows(m) ? `${SITE}/${m.link}` : null));

/** Copies it, with a toast; a sheet would cover that, and says it itself. */
export async function copyPage(page: string, says = true) {
  await Clipboard.setStringAsync(`https://${page}`);
  haptic('success');
  if (says) toast('Copied');
}

export function sharePage(page: string) {
  const url = `https://${page}`;
  void Share.share(Platform.OS === 'ios' ? { url } : { message: url }).catch(() => {});
}

/** "Your page is live" wants to show. Whose phone has seen it is kept. */
type Live = { open: boolean; seen: string[] };
export const usePageLive = create<Live>()(
  persist((): Live => ({ open: false, seen: [] }), {
    name: 'salt.pageLive',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ seen }) => ({ seen }) as Live,
  }),
);

/** A recipe was posted. The first makes the link; the owner, who has one already, sees it after the next. */
export async function posted() {
  const { link: had, readLink } = useMe.getState();
  try {
    await readLink();
  } catch (e) {
    return logEvent('error', 'link', errorText(e));
  }
  const me = useMe.getState();
  if ((had && !me.owner) || !shows(me) || usePageLive.getState().seen.includes(me.id)) return;
  usePageLive.setState((s) => ({ open: true, seen: [...s.seen, me.id] }));
}
