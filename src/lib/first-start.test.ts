/// <reference types="jest" />

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { getLinkingURL } from 'expo-linking';
import { Platform } from 'react-native';

import { cameFromLink } from './first-start';

jest.mock('expo-clipboard', () => ({ hasUrlAsync: jest.fn(async () => true) }));
jest.mock('expo-linking', () => ({ getLinkingURL: jest.fn(() => null) }));
jest.mock('./creator-link', () => ({ linkIn: (url: string) => url.split('cookwithsalt.com/')[1] }));

beforeEach(async () => {
  await AsyncStorage.clear();
  Platform.OS = 'ios';
});

it('offers it at the very first start only', async () => {
  expect(await cameFromLink()).toBe(true);
  expect(await cameFromLink()).toBe(false);
});

it('not without an address to be had', async () => {
  jest.mocked(Clipboard.hasUrlAsync).mockResolvedValueOnce(false);
  expect(await cameFromLink()).toBe(false);
});

it('not to somebody signed in already, nor when a link opened the app', async () => {
  await AsyncStorage.setItem('sb-abc-auth-token', '{}');
  expect(await cameFromLink()).toBe(false);
  await AsyncStorage.clear();
  jest.mocked(getLinkingURL).mockReturnValueOnce('https://cookwithsalt.com/maria');
  expect(await cameFromLink()).toBe(false);
});

it('only on iPhone', async () => {
  Platform.OS = 'android';
  expect(await cameFromLink()).toBe(false);
});
