import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

import { useMe, type NewsKind } from '@/data';
import { lookAtPhone } from '@/lib/phone-news';

import { openNews } from './open-news';

const KINDS: string[] = [
  'recipe',
  'reply',
  'comment',
  'subscriber',
  'payout',
  'payoutNeeds',
] satisfies NewsKind[];

/**
 * Mounted once at the root: lets salt reach a phone that has said yes (also for a cook timer),
 * keeps the bell's dot up to date, and opens what a notification is about.
 */
export function NewsFlow() {
  const signedIn = useMe((m) => m.signedIn);
  const router = useRouter();
  const client = useQueryClient();
  useEffect(() => {
    if (!signedIn) return;
    const look = () => {
      void lookAtPhone();
      void client.invalidateQueries({ queryKey: ['has-news'] });
    };
    look();
    const back = AppState.addEventListener('change', (now) => now === 'active' && look());
    const came = Notifications.addNotificationReceivedListener(look);
    return () => {
      back.remove();
      came.remove();
    };
  }, [signedIn, client]);

  const response = Notifications.useLastNotificationResponse();
  const tapped = useEffectEvent(() => {
    const data = response?.notification.request.content.data as
      { kind?: string; recipeId?: string; commentId?: string } | undefined;
    // A cook timer's is cook mode's to open.
    if (!data?.kind || !KINDS.includes(data.kind)) return;
    Notifications.clearLastNotificationResponse();
    openNews(router, { ...data, kind: data.kind as NewsKind });
  });
  useEffect(() => {
    if (signedIn && response) tapped();
  }, [signedIn, response]);
  return null;
}
