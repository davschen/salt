import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRootNavigationState, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { creatorPage } from '@/lib/creator-link';
import { Welcome } from '@/lib/welcome';

/**
 * What needs an account was tapped without one (`useSignedIn`). Signing in takes this page's place, so after it, or
 * the ✕ there, they're back where they were. With `link`, it's the first start of somebody from a creator's page.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { recipe, link } = useLocalSearchParams<{ recipe?: string; link?: string }>();
  if (link) return <FromLink />;
  return (
    <Welcome
      recipeId={recipe}
      bottom={insets.bottom + 16}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onContinue={() => router.replace('/sign-in')}
    />
  );
}

/**
 * Continue reads the address they copied on the website, and iOS asks first. A creator's link of ours opens their page,
 * with Home behind it; anything else, or a no, is Home without a word.
 */
function FromLink() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [waiting, setWaiting] = useState(false);
  // There at once, in place of the opening screen; it fades as it goes.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(setSettled, 600, true);
    return () => clearTimeout(timer);
  }, []);
  const home = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const follow = async () => {
    setWaiting(true);
    const copied = await Clipboard.getUrlAsync().catch(() => null);
    const page = copied ? await creatorPage(copied) : null;
    if (page) router.replace(page as `/creator/${string}`);
    else home();
  };
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: false, animation: settled ? 'fade' : 'none' }} />
      <Welcome
        bottom={insets.bottom + 4}
        words="You came from a creator’s page. Continue to see their recipes."
        action="Continue"
        waiting={waiting}
        onContinue={() => void follow()}
        onSkip={home}
      />
    </>
  );
}

/** Puts that page up as the app starts, and only then lets the opening screen go. */
export function GreetFromLink() {
  const router = useRouter();
  const ready = !!useRootNavigationState()?.key;
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    router.push('/welcome?link=1');
    setTimeout(() => void SplashScreen.hideAsync(), 150);
  }, [ready, router]);
  return null;
}
