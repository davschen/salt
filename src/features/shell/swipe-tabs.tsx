import { TopTabs, useTabAnimation, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import type { ReactNode } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { useTabMotion } from '@/lib/tab-motion';

import { GlassTabBar } from './glass-tab-bar';

/** The pages in order, left to right. */
const PAGES = ['gallery', 'index', 'calendar', 'profile'];
/** The dark gap between pages while swiping, like Instagram's. */
const GAP = 12;
/** About an iPhone's screen corner, so at rest the page's corners sit on the screen's. */
const CORNER = 55;

/**
 * The app's main pages side by side, like Instagram: the gallery (new recipe), Home, Calendar and
 * Profile. Pages slide under your finger as rounded cards with a dark gap between them (taps
 * on the bar switch at once); the floating glass bar's highlight follows along. The gallery has
 * no tab: you reach it by swiping right from Home or with +.
 */
export function AppTabs() {
  const scrim = useCSSVariable('--color-scrim') as string;
  // The screen's size up front: until the pager measured itself, a page drawn early (Calendar, on
  // a fresh start) took its content's width and the swipe ran past it into the gap.
  const { width, height } = useWindowDimensions();
  // On for a moment when a button asks for a one-page slide (see goToGallery).
  const slide = useTabMotion((m) => m.slide);
  return (
    <TopTabs
      tabBarPosition="bottom"
      initialLayout={{ width, height }}
      tabBar={(props: MaterialTopTabBarProps) => <GlassTabBar {...props} />}
      screenLayout={({ children, route }: { children: ReactNode; route: { name: string } }) => (
        <Page index={PAGES.indexOf(route.name)}>{children}</Page>
      )}
      screenOptions={{
        swipeEnabled: true,
        // Like Instagram: swipes slide under your finger, taps and buttons switch at once. An
        // animated jump across several pages (Profile's + to the gallery) left the pages it
        // passed blank on iOS (the pager draws only its neighbours mid-flight).
        animationEnabled: slide,
        // Every page drawn at launch: loading one in the middle of a swipe (Calendar, on a fresh
        // start) left the pager settled past it. Until first visited, a page is only its fixed
        // parts and skeletons (useVisited); the gallery waits for its first visit too.
        lazy: false,
        // What shows between the pages.
        sceneStyle: { backgroundColor: scrim },
      }}>
      <TopTabs.Screen name="gallery" />
      <TopTabs.Screen name="index" />
      <TopTabs.Screen name="calendar" />
      <TopTabs.Screen name="profile" />
    </TopTabs>
  );
}

/**
 * One page as a card: rounded like the screen, and nudged apart from its neighbour while
 * swiping so a gap opens between them (none at rest).
 */
function Page({ index, children }: { index: number; children: ReactNode }) {
  const { position } = useTabAnimation();
  const background = useCSSVariable('--color-background') as string;
  return (
    <View style={{ flex: 1 }}>
      {/* Behind the corners, the page's own colour at rest: iOS shrinks the whole page behind a
        recipe you pull back, and dark ones would show. Gone as soon as a swipe begins. */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: background,
            opacity: position.interpolate({
              inputRange: [index - 0.02, index - 0.002, index + 0.002, index + 0.02],
              outputRange: [0, 1, 1, 0],
              extrapolate: 'clamp',
            }),
          },
        ]}
      />
      <Animated.View
        style={{
          flex: 1,
          overflow: 'hidden',
          borderRadius: CORNER,
          borderCurve: 'continuous',
          backgroundColor: background,
          transform: [
            {
              translateX: position.interpolate({
                inputRange: [index - 1, index, index + 1],
                outputRange: [GAP, 0, -GAP],
                extrapolate: 'clamp',
              }),
            },
          ],
        }}>
        {children}
      </Animated.View>
    </View>
  );
}
