import * as Notifications from 'expo-notifications';
import { useEffect, useEffectEvent, useState } from 'react';

import { errorText, logEvent } from '@/data';
import { useCooksReady, useCookStore } from '@/lib/cooks';
import { noticesOf, syncNotices } from '@/lib/notices';
import { useOpenCook } from '@/lib/open-cook';
import { isMissed, openMissed, useKeepStarts, useStarts, useStartsReady } from '@/lib/starts';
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

/** How long a tap waits for the calendar, without a connection. */
const WAIT = 5000;

/**
 * Keeps the phone's notifications in step with the timers, and opens the step one is about. "Time to start" tapped
 * once that's missed opens the calendar's drawer, as the bar does.
 */
export function CookNotices() {
  const read = useCooksReady();
  const ready = useStartsReady() && read;
  const current = useKeepStarts();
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
  const [waited, setWaited] = useState<typeof response>(null);
  const tapped = useEffectEvent(() => {
    const { recipeId, step, timer } = response?.notification.request.content.data ?? {};
    if (typeof recipeId !== 'string' || typeof step !== 'number') return;
    // Whether a start is missed is the calendar's to say, unless the phone knows it isn't.
    const kept = useStarts.getState().starts.find((s) => s.recipeId === recipeId);
    const inTime = kept?.missedFrom !== undefined && !isMissed(kept, Date.now());
    if (timer === false && !inTime && !current && waited !== response) return;
    Notifications.clearLastNotificationResponse();
    hearTimers();
    if (timer === false && openMissed(recipeId)) return;
    openCook(recipeId, timer === false ? null : step);
  });
  useEffect(() => {
    if (ready && response) tapped();
  }, [ready, current, waited, response]);
  useEffect(() => {
    if (!response) return;
    const id = setTimeout(() => setWaited(response), WAIT);
    return () => clearTimeout(id);
  }, [response]);
  return null;
}
