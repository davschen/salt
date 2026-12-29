/// <reference types="jest" />
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockInsert = jest.fn();
jest.mock('./backend', () => ({
  live: true,
  db: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) },
    from: () => ({ insert: (notes: unknown) => mockInsert(notes) }),
  }),
}));
import { logEvent } from './log';

const settle = () => new Promise((done) => setTimeout(done, 20));

it('keeps what it couldn’t send, with its time, and sends it with the next', async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockInsert.mockResolvedValue({ error: { message: 'Network request failed', code: '' } });
  logEvent('error', 'look', 'lost');
  await settle();
  const kept = JSON.parse((await AsyncStorage.getItem('salt.notes'))!);
  expect(kept).toMatchObject([{ message: 'lost', user_id: 'me' }]);

  mockInsert.mockClear();
  mockInsert.mockResolvedValue({ error: null });
  logEvent('info', 'look', 'back');
  await settle();
  expect(mockInsert.mock.calls[0][0]).toMatchObject([
    { message: 'lost', at: kept[0].at },
    { message: 'back' },
  ]);
  expect(await AsyncStorage.getItem('salt.notes')).toBeNull();
});
