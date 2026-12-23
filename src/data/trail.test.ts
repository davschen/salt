import AsyncStorage from '@react-native-async-storage/async-storage';

import * as log from './log';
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
