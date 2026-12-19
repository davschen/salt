import { TopTabs } from 'expo-router/js-top-tabs';
import { useNavigation } from 'expo-router';
import { useCSSVariable } from 'uniwind';

/**
 * The full-screen player with its creator's page beside it: swipe left from the video and the
 * creator slides in under your finger, swipe right to go back. No tab bar. The stack's back
 * button turns from the light on-video colour to the text colour over the creator's page.
 */
export function RecipePager() {
  const navigation = useNavigation();
  const onVideo = useCSSVariable('--color-on-glass-dark') as string;
  const text = useCSSVariable('--color-text') as string;
  const background = useCSSVariable('--color-background') as string;
  return (
    <TopTabs
      tabBar={() => null}
      screenOptions={{
        swipeEnabled: true,
        lazy: true,
        sceneStyle: { backgroundColor: background },
      }}
      screenListeners={{
        state: (e) => {
          const { index } = (e.data as { state: { index: number } }).state;
          navigation.setOptions({
            headerTintColor: index === 0 ? onVideo : text,
            statusBarStyle: index === 0 ? 'light' : undefined,
          });
        },
      }}>
      <TopTabs.Screen name="index" />
      <TopTabs.Screen name="creator" />
    </TopTabs>
  );
}
