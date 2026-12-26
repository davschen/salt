import type { MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { House, User, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe } from '@/data';
import { TAB_BAR_HEIGHT, tabBarBottom } from '@/lib/layout';
import { slideTo } from '@/lib/tab-motion';
import { CalendarPageGlyph, haptic, Icon, OnVideo } from '@/ui';

const TABS: { name: string; label: string; icon: LucideIcon }[] = [
  { name: 'index', label: 'Home', icon: House },
  { name: 'calendar', label: 'Calendar', icon: CalendarPageGlyph },
  { name: 'profile', label: 'Profile', icon: User },
];
const INSET = 4;

/**
 * The floating tab bar: Apple's Liquid Glass on iOS 26 (the system material, via
 * expo-glass-effect), a blurred, tinted capsule before that. Icon-only (labels are for screen
 * readers). The highlight behind the selected icon slides with the pages; the bar fades away as
 * you swipe into the gallery.
 */
export function GlassTabBar({ state, navigateToTab, position }: MaterialTopTabBarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const slot = (width - INSET * 2) / TABS.length;
  // Each tab's page in the pager (the gallery sits before Home, with no tab).
  const pages = TABS.map((tab) => state.routes.findIndex((r) => r.name === tab.name));
  const FIRST = pages[0] ?? 0;
  const highlight = position.interpolate({
    inputRange: pages,
    outputRange: pages.map((_, i) => INSET + i * slot),
    extrapolate: 'clamp',
  });
  const shown = position.interpolate({
    inputRange: [0, FIRST],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const glass = isLiquidGlassAvailable();
  // Signed out, Profile is dark in light mode too (`Welcome`), and so is what lies over it.
  const signedIn = useMe((m) => m.signedIn);
  const dark = !signedIn && state.routes[state.index]?.name === 'profile';

  const bar = (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="w-[62%] flex-row overflow-hidden rounded-full"
      style={{ height: TAB_BAR_HEIGHT }}>
      {glass ? (
        <GlassView
          glassEffectStyle="regular"
          colorScheme={dark ? 'dark' : 'auto'}
          isInteractive
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <>
          <BlurView
            intensity={40}
            tint={dark ? 'dark' : 'default'}
            style={StyleSheet.absoluteFill}
          />
          <View className="absolute inset-0 rounded-full border border-surface-subtle bg-surface/70" />
        </>
      )}
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          className="absolute rounded-full bg-text/10"
          style={{
            top: INSET,
            bottom: INSET,
            width: slot,
            transform: [{ translateX: highlight }],
          }}
        />
      ) : null}
      {TABS.map((tab, i) => {
        const page = pages[i] ?? 0;
        const selected = state.index === page;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => {
              const key = state.routes[page]?.key;
              if (!selected && key) {
                haptic('select');
                // Slide there, as a swipe would, instead of jumping.
                slideTo(() => navigateToTab(key));
              }
            }}
            className="flex-1 items-center justify-center">
            <Icon icon={tab.icon} size={28} tone={selected ? 'text' : 'subtle'} filled={selected} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Animated.View
      pointerEvents={state.index < FIRST ? 'none' : 'box-none'}
      className="absolute inset-x-0 bottom-0 items-center"
      style={{
        paddingBottom: tabBarBottom(insets.bottom),
        opacity: shown,
        transform: [
          { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
        ],
      }}>
      {dark ? <OnVideo>{bar}</OnVideo> : bar}
    </Animated.View>
  );
}
