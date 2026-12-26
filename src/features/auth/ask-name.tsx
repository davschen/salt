import { usePathname, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef } from 'react';

import { useMe } from '@/data';

/** Somebody who closed the app before giving a name is asked for it when they're back. Mounted once, at the root. */
export function AskName() {
  const router = useRouter();
  const pathname = usePathname();
  const wanted = useMe((m) => m.signedIn && !m.named);
  const asked = useRef(false);
  const ask = useEffectEvent(() => {
    if (asked.current || pathname === '/sign-in') return;
    asked.current = true;
    router.push('/sign-in');
  });
  useEffect(() => {
    if (wanted) ask();
  }, [wanted]);
  return null;
}
