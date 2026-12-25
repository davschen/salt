import '@/global.css';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import { router, DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useCSSVariable, useUniwind } from 'uniwind';
import { useCookStore } from '@/lib/cooks';
import { useCookFrom, useCookJump } from '@/lib/open-cook';

import { FollowFlow } from '@/features/creator';
import { CalendarFlow } from '@/features/calendar';
import { ContinueBar, CookAlarm, CookNotices } from '@/features/cook';
import { NewsFlow } from '@/features/news';
import { PayoutsFlow } from '@/features/payouts';
import { CommentsFlow, RecipeLayers } from '@/features/recipe';
import { DataProvider, reportCrash } from '@/data';
import { restoreAppearance } from '@/lib/appearance';
import { useToastPlace } from '@/lib/layout';
import { useNativeHeader, useVideoHeader } from '@/lib/native-header';
import { useLayers } from '@/lib/recipe-layer';
import { SafetyFlow } from '@/lib/safety-sheet';
import { ToastHost } from '@/ui';

SplashScreen.preventAutoHideAsync();

/** Screens that are always dark (video), so the status bar stays light on them. */
const ALWAYS_DARK = /^\/(recipe|cook)\//;

const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ID = 'r-gnocchi';
const shut = () => (globalThis as { shut?: () => void }).shut?.();
async function hammer() {
  await nap(12000);
  const say = (what: string) => console.log(`[salt:try] ${what}`);
  useCookStore.setState({
    cooks: { [ID]: { step: 2, rounds: {}, serves: 4, finished: [1], timers: [], readyAt: null, at: Date.now() } } as never,
  });
  await nap(2000);
  const open = (from: 'bar' | 'below') => {
    if (from === 'bar') useCookJump.setState({ to: { recipeId: ID, step: 2 } });
    useCookFrom.setState({ from });
    router.push(`/cook/${ID}` as never);
  };
  say('FILM');
  for (const from of ['bar', 'below', 'bar', 'below'] as const) {
    say(`slow ${from}`);
    open(from);
    await nap(3500);
    shut();
    await nap(2500);
  }
  say('FILMED');
  for (const from of ['bar', 'below'] as const) {
    for (let i = 0; i < 50; i += 1) {
      say(`${from} ${i}`);
      open(from);
      await nap(150 + (i % 6) * 120);
      shut();
      while (useCookFrom.getState().up) await nap(8);
      await nap((i % 3) * 40);
    }
    await nap(3000);
    say(`${from} survived`);
  }
  say('ALL DONE');
}
let hammering = false;

export default function RootLayout() {
  const pathname = usePathname();
  const [fontsLoaded] = useFonts({
    InstrumentSerif_400Regular,
    SaltDisplayCaps_400Regular: require('../../assets/fonts/SaltDisplayCaps-Regular.ttf'),
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const [themeRestored, setThemeRestored] = useState(false);
  const { theme } = useUniwind();
  const background = useCSSVariable('--color-background') as string;
  const isDark = theme === 'dark';
  // Behind everything is the phone's own window, white unless it's told: you see it round a page that iOS makes
  // smaller, as cook mode is pulled down.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(background);
  }, [background]);
  // A recipe in its layer, all the way open.
  const playing = useLayers((s) => s.layers.some((l) => l.state === 'open' && l.away !== 'away'));
  const header = useNativeHeader();
  const videoHeader = useVideoHeader();

  useEffect(() => {
    void reportCrash();
  }, []);

  useEffect(() => {
    restoreAppearance().finally(() => setThemeRestored(true));
  }, []);

  const ready = fontsLoaded && themeRestored;

  useEffect(() => {
    if (ready && !hammering) {
      hammering = true;
      void hammer();
    }
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <DataProvider>
        <ThemeProvider
          value={{
            ...(isDark ? DarkTheme : DefaultTheme),
            colors: { ...(isDark ? DarkTheme : DefaultTheme).colors, background },
          }}>
          {/* The recipe player and cook mode are always dark, whatever the app's mode. */}
          <StatusBar style={isDark || playing || ALWAYS_DARK.test(pathname) ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: background },
              // On iOS each screen of the stack sets the status bar; this follows the app's mode.
              statusBarStyle: isDark || playing ? 'light' : 'dark',
            }}>
            {/* The tabs draw their own top bars, but keep an invisible native bar: popping back to
                a screen without one made iOS slide the whole bar (back button too) away with the
                page; with one, the back button fades out in place. */}
            <Stack.Screen
              name="(tabs)"
              options={{
                headerShown: true,
                headerTransparent: true,
                headerTitle: '',
                headerShadowVisible: false,
                headerBackVisible: false,
              }}
            />
            {/* The recipe player and cook mode are always dark. */}
            <Stack.Screen
              name="recipe/[id]"
              // Swiping right on the video is handled by the player (RecipeFeed); iOS keeps the edge.
              options={({ route }) => ({
                ...{ ...videoHeader, statusBarStyle: 'light' as const },
                // Without a picture to open from (a link, a notification) it fades; a layer's copy
                // (`Parked`) comes and goes unseen.
                animation: route.params && 'parked' in route.params ? 'none' : 'fade',
              })}
            />
            {/* A recipe in the making closes only with its ✕, never by a swipe. */}
            <Stack.Screen name="create" options={{ gestureEnabled: false }} />
            {/* Cook mode covers the whole screen, and closes only with its ✕: no drag, swipe or pinch
                (owner, 2026-12-24: "you should be locked in"). */}
            <Stack.Screen
              name="cook/[id]"
              options={{
                statusBarStyle: 'light',
                presentation: 'transparentModal',
                // Its own flight (`cook-flight.tsx`), over a page that stays as it is.
                animation: 'none',
                contentStyle: { backgroundColor: 'transparent' },
                gestureEnabled: false,
              }}
            />
            {/* Pushed screens use the native header: system back button, serif title. */}
            <Stack.Screen name="search" options={{ ...header, title: 'SEARCH' }} />
            {/* Opened by swiping left on a video: swipe right anywhere to go back to it. */}
            <Stack.Screen
              name="creator/[id]"
              options={{ ...header, title: '', fullScreenGestureEnabled: true }}
            />
            <Stack.Screen name="notifications" options={{ ...header, title: 'NOTIFICATIONS' }} />
            <Stack.Screen
              name="notification-settings"
              options={{ ...header, title: 'WHAT YOU GET' }}
            />
            <Stack.Screen name="subscriptions" options={{ ...header, title: 'SUBSCRIPTIONS' }} />
            <Stack.Screen name="earnings" options={{ ...header, title: 'EARNINGS' }} />
            <Stack.Screen name="payouts" options={{ ...header, title: 'PAYOUTS' }} />
            <Stack.Screen name="subscribers" options={{ ...header, title: 'YOUR SUBSCRIBERS' }} />
            <Stack.Screen name="emails" options={{ ...header, title: 'EMAILS' }} />
            <Stack.Screen name="blocked" options={{ ...header, title: 'BLOCKED PEOPLE' }} />
            <Stack.Screen name="reports" options={{ ...header, title: 'REPORTS' }} />
            <Stack.Screen name="import" options={{ ...header, title: 'IMPORT PAYING FANS' }} />
          </Stack>
          <RecipeLayers />
          <CalendarFlow />
          <CommentsFlow />
          {/* Cook mode covers the whole phone, so it has its own. */}
          {pathname.startsWith('/cook/') ? null : <SafetyFlow />}
          <FollowFlow />
          <NewsFlow />
          <PayoutsFlow />
          <ContinueBar />
          <CookAlarm />
          <CookNotices />
          <Toasts />
        </ThemeProvider>
      </DataProvider>
    </GestureHandlerRootView>
  );
}

/** Of its own, so that only the toast is drawn again when its place changes. */
const Toasts = () => <ToastHost above={useToastPlace()} />;
