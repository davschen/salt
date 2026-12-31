import { useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { goesOn, refresh } from '@/data';
import { haptic, toast } from '@/ui';

import { askAgain } from './fresh-links';

/** The wheel stays this long at least, so you see that something happened. */
const SEEN = 500;

/** Each pull is a new one: what an older one was still waiting for is dropped. */
let pulls = 0;
let away: (() => void) | undefined;

async function ask(client: QueryClient, keys: QueryKey[]) {
  const mine = ++pulls;
  away?.();
  askAgain();
  const came = await refresh(client, keys);
  if (came || mine !== pulls) return;
  const again = () => void ask(client, keys);
  away = toast('No connection', { label: 'Try again', onPress: again }, true);
  // It goes by itself once the connection is back, and then it all loads.
  void goesOn().then(() => {
    if (mine === pulls) again();
  });
}

/**
 * Pull down to refresh, the same on every page that has it: give a scroll view's `refreshControl` what this
 * returns. `keys`: the lists of the page. `offset`: where the wheel shows, under what floats at the top.
 */
export function usePull(keys: QueryKey[], offset?: number) {
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const muted = useCSSVariable('--color-text-muted') as string | undefined;
  const pull = () => {
    haptic('tap');
    setRefreshing(true);
    const seen = new Promise((done) => setTimeout(done, SEEN));
    void Promise.all([ask(client, keys), seen]).then(() => setRefreshing(false));
  };
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={pull}
      tintColor={muted}
      colors={muted ? [muted] : undefined}
      progressViewOffset={offset}
    />
  );
}
