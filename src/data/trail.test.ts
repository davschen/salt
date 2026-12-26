import AsyncStorage from '@react-native-async-storage/async-storage';

import { AppState } from 'react-native';

import * as log from './log';
import { useOnline } from './online';
import { allDone, reportCrash, underWay } from './trail';

it('logs what was under way when the app went down, once', async () => {
  const logged = jest.spyOn(log, 'logEvent').mockImplementation(() => {});
  await underWay('reading pictures from 12 of 79');
  await reportCrash();
  expect(logged).toHaveBeenCalledTimes(1);
  expect(logged).toHaveBeenCalledWith('error', 'crash', expect.stringMatching(/from 12 of 79$/));
  await reportCrash();
  await underWay('new recipe opened');
  await allDone();
  await reportCrash();
  expect(logged).toHaveBeenCalledTimes(1);
  expect(await AsyncStorage.getItem('salt.trail')).toBeNull();
});

it('tells a crash from somebody leaving, and says when memory or the connection was short', async () => {
  const logged = jest.spyOn(log, 'logEvent').mockImplementation(() => {});
  logged.mockClear();
  const on: Record<string, () => void> = {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, heard) => {
    on[type] = heard as () => void;
    return { remove() {} } as never;
  });
  await reportCrash();
  useOnline.setState({ offline: true });
  await underWay('pictures read');
  on.memoryWarning();
  AppState.currentState = 'background';
  on.change();
  await reportCrash();
  expect(logged.mock.calls[0][2]).toMatch(/pictures read, left, low memory 1×, offline$/);
  AppState.currentState = 'active';
  useOnline.setState({ offline: false });
});
