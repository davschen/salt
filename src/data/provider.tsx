import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';

import { db, live } from './backend';
import { queryClient, restoreCache } from './cache';
import { loadMe } from './me';

export function DataProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => (live ? queryClient : new QueryClient()));
  useEffect(() => {
    if (!live) return;
    let stop: (() => void) | undefined;
    void restoreCache(client).then((unsubscribe) => (stop = unsubscribe));
    return () => stop?.();
  }, [client]);
  useEffect(() => {
    if (!live) return;
    // Supabase advises not awaiting its own calls inside this callback, hence the timeout.
    const { data } = db().auth.onAuthStateChange((_event, session) => {
      setTimeout(
        () => void loadMe(session?.user.id ?? null).then(() => client.invalidateQueries()),
      );
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
