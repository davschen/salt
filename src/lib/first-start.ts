import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { getLinkingURL } from 'expo-linking';
import { Platform } from 'react-native';

import { linkIn } from './creator-link';

const KEY = 'salt.started';

/**
 * Whether to offer the creator somebody came from (owner, 2026-12-31). Apple passes nothing through an install, so the
 * website's button copies their link. Yes only at the very first start, and when there's an address to be had: asking
 * that much makes iOS ask nothing. Not when a link opened the app, which takes them there by itself.
 */
export async function cameFromLink(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    const kept = await AsyncStorage.getAllKeys();
    if (kept.includes(KEY)) return false;
    await AsyncStorage.setItem(KEY, '1');
    // Signed in already: they had the app before this was kept.
    if (kept.some((k) => k.startsWith('sb-')) || linkIn(getLinkingURL() ?? '')) return false;
    return await Clipboard.hasUrlAsync();
  } catch {
    return false;
  }
}
