import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe } from '@/data';
import { Welcome } from '@/lib/welcome';

import { CameraRollScreen } from './camera-roll-screen';

/**
 * The gallery as the page left of Home in the tab pager (swipe right from Home, like Instagram's
 * camera). Signed out, it's the way in.
 */
export function GalleryTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const signedIn = useMe((m) => m.signedIn);
  const focused = useIsFocused();
  // Once shown, stay active: the library keeps loading while you swipe away and back.
  const [seen, setSeen] = useState(false);
  if (focused && !seen) setSeen(true);
  const home = () => router.navigate('/');

  if (!signedIn) {
    return (
      <Welcome
        bottom={insets.bottom + 16}
        onClose={home}
        onContinue={() => router.push('/sign-in')}
      />
    );
  }
  return <CameraRollScreen active={seen || focused} onClose={home} />;
}
