import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Welcome } from '@/lib/welcome';

/**
 * What needs an account was tapped without one (`useSignedIn`). Signing in takes this page's place, so after it, or
 * the ✕ there, they're back where they were.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { recipe } = useLocalSearchParams<{ recipe?: string }>();
  return (
    <Welcome
      recipeId={recipe}
      bottom={insets.bottom + 16}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onContinue={() => router.replace('/sign-in')}
    />
  );
}
