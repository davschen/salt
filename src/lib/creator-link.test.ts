import { creatorAt } from '@/data';

import { redirectSystemPath } from './creator-link';

const placeFor = (path: string) => redirectSystemPath({ path });

jest.mock('@/data', () => ({ creatorAt: jest.fn() }));
const mockSaid: string[] = [];
jest.mock('@/ui', () => ({ toast: (s: string) => mockSaid.push(s) }));
const ask = creatorAt as jest.Mock;
const web = jest.fn();
beforeEach(() => {
  mockSaid.length = 0;
  ask.mockReset();
  global.fetch = web.mockReset().mockImplementation(async (url: string) => ({ url })) as never;
});

it('opens a creator’s page from their link, and leaves our own addresses alone', async () => {
  ask.mockResolvedValue('c1');
  expect(await placeFor('https://cookwithsalt.com/Maria?igsh=x')).toBe('/creator/c1');
  expect(ask).toHaveBeenCalledWith('maria');
  expect(await placeFor('salt://cookwithsalt.com/maria')).toBe('/creator/c1');
  for (const own of ['salt://recipe/r1', '/calendar', 'https://cookwithsalt.com/'])
    expect(await placeFor(own)).toBe(own);
});

it('follows a link they had before, and says so when there’s nobody or no connection', async () => {
  ask.mockImplementation(async (link: string) => (link === 'maria' ? 'c1' : null));
  web.mockResolvedValueOnce({ url: 'https://cookwithsalt.com/maria' });
  expect(await placeFor('https://cookwithsalt.com/mary')).toBe('/creator/c1');
  expect(await placeFor('https://cookwithsalt.com/nobody')).toBe('/');
  expect(mockSaid).toEqual(['Nobody has that link any more']);
  ask.mockRejectedValue(new Error('offline'));
  expect(await placeFor('https://cookwithsalt.com/maria')).toBe('/');
  expect(mockSaid[1]).toMatch(/^That page didn’t open/);
});
