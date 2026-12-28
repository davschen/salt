import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { openBrowserAsync } from 'expo-web-browser';
import { Platform, Share } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { errorText, logEvent, myPage, useMe } from '@/data';
import { haptic, toast } from '@/ui';

export const SITE = 'cookwithsalt.com';

/** Your page's address as you'd say it, "cookwithsalt.com/maria", or null. */
export const useMyPage = () => useMe((m) => (m.link ? `${SITE}/${m.link}` : null));

/** Copies it, with a toast; a sheet would cover that, and says it itself. */
export async function copyPage(page: string, says = true) {
  await Clipboard.setStringAsync(`https://${page}`);
  haptic('success');
  if (says) toast('Copied');
}

/** Opens your page in the app's browser. For the owner that's a look only he gets, for an hour: never kept or shown. */
export async function openPage() {
  try {
    const url = await myPage();
    if (url) await openBrowserAsync(url);
    else toast('Nobody can see your page for now');
  } catch (e) {
    logEvent('error', 'link', `page not opened: ${errorText(e)}`);
    toast('Couldn’t open your page. Check your connection and try again');
  }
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
  if ((had && !me.owner) || !me.link || usePageLive.getState().seen.includes(me.id)) return;
  usePageLive.setState((s) => ({ open: true, seen: [...s.seen, me.id] }));
}
