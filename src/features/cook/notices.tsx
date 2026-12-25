import * as Notifications from 'expo-notifications';
import { useEffect, useEffectEvent } from 'react';

import { errorText, logEvent } from '@/data';
import { useCooksReady, useCookStore } from '@/lib/cooks';
import { noticesOf, syncNotices } from '@/lib/notices';
import { useOpenCook } from '@/lib/open-cook';
import { useKeepStarts, useStarts, useStartsReady } from '@/lib/starts';
import { hearTimers } from '@/lib/timers';

// With the app open, a timer rings and shows for itself; a schedule's reminder still needs saying.
Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const show = !request.content.data?.timer;
    return {
      ...{ shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show },
      shouldSetBadge: false,
    };
  },
});

/** Keeps the phone's notifications in step with the timers, and opens the step one is about. */
export function CookNotices() {
  const read = useCooksReady();
  const ready = useStartsReady() && read;
  useKeepStarts();
  useEffect(() => {
    if (!ready) return;
    const sync = () =>
      void syncNotices(() =>
        noticesOf(useCookStore.getState().cooks, useStarts.getState().starts, Date.now()),
      ).catch((e: unknown) => logEvent('error', 'notices', errorText(e)));
    sync();
    const stops = [useCookStore.subscribe(sync), useStarts.subscribe(sync)];
    return () => stops.forEach((stop) => stop());
  }, [ready]);

  const response = Notifications.useLastNotificationResponse();
  const openCook = useOpenCook();
  const tapped = useEffectEvent(() => {
    const { recipeId, step, timer } = response?.notification.request.content.data ?? {};
    if (typeof recipeId !== 'string' || typeof step !== 'number') return;
    Notifications.clearLastNotificationResponse();
    hearTimers();
    openCook(recipeId, timer === false ? null : step);
  });
  useEffect(() => {
    if (ready && response) tapped();
  }, [ready, response]);
  return null;
}
