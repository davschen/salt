import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { live } from './backend';
import { loadMe, useMe } from './me';
import { nudge, useOnline } from './online';

/** How long a pull waits for its lists before it says there's no connection. */
export const PATIENCE = 10_000;

/**
 * What's on screen under `keys`, asked for again from scratch, and whatever waits between two tries goes on now.
 * Of a list in pages only the first is asked for; what's there stays until it comes. False: it didn't come.
 */
export async function refresh(client: QueryClient, keys: QueryKey[]) {
  nudge();
  if (useOnline.getState().offline) return false;
  const shown = keys.flatMap((queryKey) =>
    client.getQueryCache().findAll({ queryKey, type: 'active' }),
  );
  const asked = shown.map(async (query) => {
    // One that's already on its way may be the one that hangs.
    await client.cancelQueries({ queryKey: query.queryKey, exact: true });
    const options = { ...query.options, queryKey: query.queryKey, staleTime: 0, retry: false };
    if ('getNextPageParam' in options)
      await client.fetchInfiniteQuery({ ...options, pages: 1 } as never);
    else await client.fetchQuery(options as never);
  });
  // Who you are: your calendar, your subscriptions, your payouts.
  const id = live ? useMe.getState().id : null;
  if (id) asked.push(loadMe(id));
  let tired: ReturnType<typeof setTimeout> | undefined;
  const came = await Promise.race([
    Promise.all(asked).then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((late) => (tired = setTimeout(late, PATIENCE, false))),
  ]);
  clearTimeout(tired);
  return came;
}
