import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { errorText, logEvent, savePushToken } from '@/data';

/** The phone's own answer about notifications: `ask` until someone has been asked. */
export type Says = 'ask' | 'yes' | 'no';

/** `says` is null until it's been looked up. `offered`: salt has asked, in the follow drawer, once. */
export const usePhoneNews = create<{ says: Says | null; offered: boolean }>(() => ({
  says: null,
  offered: false,
}));

const OFFERED = 'news-offered';
/** Android's name for them in Settings, apart from cook timers. */
const CHANNEL = 'default';

/** Looks up what the phone says now (it can change in Settings), and lets salt reach it if it's yes. */
export async function lookAtPhone(): Promise<Says> {
  const now = await Notifications.getPermissionsAsync();
  const says = now.granted
    ? 'yes'
    : now.status === Notifications.PermissionStatus.UNDETERMINED
      ? 'ask'
      : 'no';
  usePhoneNews.setState({ says, offered: (await AsyncStorage.getItem(OFFERED)) === 'yes' });
  if (says === 'yes') void reach();
  return says;
}

/** The phone's own question; it comes only after a yes to salt's. */
export async function askPhone(): Promise<boolean> {
  await channel();
  const { granted } = await Notifications.requestPermissionsAsync();
  usePhoneNews.setState({ says: granted ? 'yes' : 'no' });
  offeredNews();
  if (granted) void reach();
  return granted;
}

/** Salt asked, whatever the answer: never again. */
export function offeredNews() {
  usePhoneNews.setState({ offered: true });
  void AsyncStorage.setItem(OFFERED, 'yes');
}

// Android asks, and shows, only once there's a channel.
const channel = async () =>
  Platform.OS === 'android' &&
  Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'News',
    importance: AndroidImportance.DEFAULT,
  });

/** Tells the server where this phone is. */
async function reach() {
  try {
    await channel();
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string;
    await savePushToken((await Notifications.getExpoPushTokenAsync({ projectId })).data);
  } catch (e) {
    logEvent('error', 'news', `no push token: ${errorText(e)}`);
  }
}
