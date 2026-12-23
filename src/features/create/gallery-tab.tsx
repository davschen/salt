import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe } from '@/data';
import { Button, Text } from '@/ui';

import { CameraRollScreen } from './camera-roll-screen';

/**
 * The gallery as the page left of Home in the tab pager (swipe right from Home, like Instagram's
 * camera). Signed out, it asks you to sign in first.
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
      <View className="flex-1 gap-3 bg-background px-5" style={{ paddingTop: insets.top + 72 }}>
        <Text variant="title">New recipe</Text>
        <Text tone="muted">Sign in to post your own recipe videos.</Text>
        <View className="items-start pt-2">
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </View>
      </View>
    );
  }
  return <CameraRollScreen active={seen || focused} onClose={home} />;
}
