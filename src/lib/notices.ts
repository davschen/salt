import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import type { Cooking } from './cooks';
import { startsLeft, type Start } from './starts';

/**
 * Notifications the phone shows by itself, with the app closed. They always follow from what's
 * saved: `syncNotices` compares, so pausing, adding a minute, finishing early or stopping a cook
 * needs no cancelling of its own.
 */
export type Notice = {
  id: string;
  at: number;
  title: string;
  body: string;
  recipeId: string;
  step: number;
  /** A timer's end, which the open app rings for itself. */
  timer: boolean;
};

/** What should be waiting to go off: each running timer, and when to start what's planned. */
export const noticesOf = (
  cooks: Record<string, Cooking>,
  starts: Start[],
  now: number,
): Notice[] => [
  ...Object.entries(cooks).flatMap(([recipeId, cook]) =>
    cook.timers
      .filter((t) => t.paused === undefined && t.endsAt > now)
      .map((t) => ({
        // The end time is in the id: a timer moved is a new notice, and the old one goes.
        id: `cook:${recipeId}:${t.id}:${t.endsAt}`,
        at: t.endsAt,
        ...t.notice,
        recipeId,
        step: t.step,
        timer: true,
      })),
  ),
  ...startsLeft(cooks, starts)
    .filter((r) => r.at > now)
    .map(({ recipeId, step, at, title, body }) => ({
      ...{ id: `cook:${recipeId}:do-${step}:${at}`, timer: false },
      ...{ recipeId, step, at, title, body },
    })),
];

const CHANNEL = 'timers';

/** Asks once, the first time there's something to say; never again after an answer. */
async function allowed() {
  const now = await Notifications.getPermissionsAsync();
  if (now.status !== Notifications.PermissionStatus.UNDETERMINED) return now.granted;
  // Android asks only once there's a channel.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Timers',
    importance: AndroidImportance.MAX,
  });
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function sync(wanted: Notice[]) {
  const ids = new Set(wanted.map((n) => n.id));
  const waiting = (await Notifications.getAllScheduledNotificationsAsync())
    .map((n) => n.identifier)
    .filter((id) => id.startsWith('cook:'));
  for (const id of waiting)
    if (!ids.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  const missing = wanted.filter((n) => !waiting.includes(n.id));
  if (!missing.length || !(await allowed())) return;
  for (const n of missing) {
    // Asking can take a while; one that ended meanwhile has rung in the app.
    if (n.at <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: {
        title: n.title,
        body: n.body,
        sound: true,
        data: { recipeId: n.recipeId, step: n.step, timer: n.timer },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: n.at,
        channelId: CHANNEL,
      },
    });
  }
}

let queue = Promise.resolve();
/** One at a time, so two quick changes can't cross. */
export const syncNotices = (wanted: () => Notice[]) =>
  (queue = queue.catch(() => {}).then(() => sync(wanted())));
