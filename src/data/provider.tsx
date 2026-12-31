import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';

import { db, live } from './backend';
import { queryClient, restoreCache, retry } from './cache';
import { loadMe } from './me';
import { source } from './source';

export function DataProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() =>
    live ? queryClient : new QueryClient({ defaultOptions: { queries: { retry } } }),
  );
  useEffect(() => {
    if (!live) return;
    let stop: (() => void) | undefined;
    void restoreCache(client).then((unsubscribe) => (stop = unsubscribe));
    return () => stop?.();
  }, [client]);
  useEffect(() => {
    if (!live) return;
    // Supabase advises not awaiting its own calls inside this callback, hence the timeout.
    const { data } = db().auth.onAuthStateChange((event, session) => {
      setTimeout(
        () =>
          void loadMe(session?.user.id ?? null).then(() => {
            void client.invalidateQueries();
            // Once per sign-in: clear this person's leftover uploads on Mux.
            if (session && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
              void source.sweepUploads();
            }
          }),
      );
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
