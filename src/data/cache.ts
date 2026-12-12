import { QueryClient } from '@tanstack/react-query';

/** The app's one query cache, so viewer changes (sign-in, subscribing) can refresh what's shown. */
export const queryClient = new QueryClient();
