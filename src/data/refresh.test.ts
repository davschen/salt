import { InfiniteQueryObserver, QueryClient } from '@tanstack/react-query';

import { useOnline } from './online';
import { PATIENCE, refresh } from './refresh';

afterEach(() => {
  jest.useRealTimers();
  useOnline.setState({ offline: false });
});

/** A list in pages on screen, two pages down. */
async function list(client: QueryClient) {
  const queryFn = jest.fn(({ pageParam }: { pageParam: number }) => Promise.resolve(pageParam));
  const observer = new InfiniteQueryObserver(client, {
    queryKey: ['home'],
    queryFn,
    initialPageParam: 0,
    getNextPageParam: (last: number) => last + 1,
    retry: false,
  });
  const stop = observer.subscribe(() => {});
  await observer.refetch();
  await observer.fetchNextPage();
  queryFn.mockClear();
  return { queryFn, stop, pages: () => client.getQueryData<{ pages: number[] }>(['home'])!.pages };
}

test('asks for the first page only', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const { queryFn, pages, stop } = await list(client);
  await expect(refresh(client, [['home']])).resolves.toBe(true);
  expect(queryFn).toHaveBeenCalledTimes(1);
  expect(pages()).toEqual([0]);
  stop();
});

test('with no connection nothing is asked for and what’s there stays', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const { queryFn, pages, stop } = await list(client);
  useOnline.setState({ offline: true });
  await expect(refresh(client, [['home']])).resolves.toBe(false);
  expect(queryFn).not.toHaveBeenCalled();
  expect(pages()).toEqual([0, 1]);
  stop();
});

test('gives up after ten seconds and keeps what’s there', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const { queryFn, pages, stop } = await list(client);
  queryFn.mockImplementation(() => new Promise<number>(() => {}));
  jest.useFakeTimers();
  const came = refresh(client, [['home']]);
  await jest.advanceTimersByTimeAsync(PATIENCE);
  await expect(came).resolves.toBe(false);
  expect(pages()).toEqual([0, 1]);
  stop();
  client.clear();
});
