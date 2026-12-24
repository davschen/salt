import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSound } from './sound';

it('keeps cook mode’s sound on the phone, and never what you browse with', async () => {
  useSound.setState({ browsing: false, cooking: true });
  await new Promise((done) => setTimeout(done, 0));
  expect(JSON.parse((await AsyncStorage.getItem('salt.sound'))!).state).toEqual({ cooking: true });
});
