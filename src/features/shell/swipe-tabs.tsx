import { TopTabs, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { useCSSVariable } from 'uniwind';

import { GlassTabBar } from './glass-tab-bar';

/**
 * The app's main pages side by side, like Instagram: the gallery (new recipe), Home, Saves and
 * Profile. Pages slide under your finger; the floating glass bar's highlight follows along.
 * The gallery has no tab: you reach it by swiping right from Home or with +.
 */
export function AppTabs() {
  const background = useCSSVariable('--color-background') as string;
  return (
    <TopTabs
      tabBarPosition="bottom"
      tabBar={(props: MaterialTopTabBarProps) => <GlassTabBar {...props} />}
      screenOptions={{
        swipeEnabled: true,
        animationEnabled: true,
        lazy: true,
        lazyPreloadDistance: 1,
        sceneStyle: { backgroundColor: background },
      }}>
      <TopTabs.Screen name="gallery" />
      <TopTabs.Screen name="index" />
      <TopTabs.Screen name="saves" />
      <TopTabs.Screen name="profile" />
    </TopTabs>
  );
}
