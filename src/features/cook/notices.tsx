import * as Notifications from 'expo-notifications';
import { useEffect, useEffectEvent } from 'react';

import { errorText, logEvent } from '@/data';
import { useCooksReady, useCookStore } from '@/lib/cooks';
import { noticesOf, syncNotices } from '@/lib/notices';
import { useOpenCook } from '@/lib/open-cook';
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
  const ready = useCooksReady();
  useEffect(() => {
    if (!ready) return;
    const sync = () =>
      void syncNotices(() => noticesOf(useCookStore.getState().cooks, Date.now())).catch(
        (e: unknown) => logEvent('error', 'notices', errorText(e)),
      );
    sync();
    return useCookStore.subscribe(sync);
  }, [ready]);

  const response = Notifications.useLastNotificationResponse();
  const openCook = useOpenCook();
  const tapped = useEffectEvent(() => {
    const { recipeId, step } = response?.notification.request.content.data ?? {};
    if (typeof recipeId !== 'string' || typeof step !== 'number') return;
    Notifications.clearLastNotificationResponse();
    hearTimers();
    openCook(recipeId, step);
  });
  useEffect(() => {
    if (ready && response) tapped();
  }, [ready, response]);
  return null;
}
