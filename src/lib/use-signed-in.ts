import { useRouter } from 'expo-router';

import { useMe } from '@/data';

import { go } from './recipe-layer';

/**
 * Wraps an action that needs an account (like, save, follow, subscribe, comment): runs it when
 * signed in, otherwise opens the sign-up wall.
 */
export function useSignedIn() {
  const router = useRouter();
  const signedIn = useMe((m) => m.signedIn);
  return <A extends unknown[]>(action: (...args: A) => void) =>
    (...args: A) => {
      if (signedIn) action(...args);
      else go(router, '/sign-in');
    };
}
