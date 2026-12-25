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
import { View } from 'react-native';
import { CardMedia } from '@/features/home/card-media';
import { useCookStore } from '@/lib/cooks';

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
const TIMES = 50;
let showCards: (on: boolean) => void = () => {};
function Cards() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    showCards = setOn;
  }, []);
  const uri =
    'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8';
  return on ? (
    <View style={{ position: 'absolute', top: 100, left: 40, width: 200, height: 250 }}>
      <CardMedia media={{ uri, duration: 60 }} active lent={false} />
    </View>
  ) : null;
}
async function hammer() {
  await nap(15000);
  const say = (what: string) => console.log(`[salt:try] ${what}`);
  const go = async (name: string, path: string) => {
    for (let i = 0; i < TIMES; i += 1) {
      say(`${name} ${i}`);
      router.push(path as never);
      await nap(200 + (i % 6) * 90);
      router.back();
      await nap(120 + (i % 4) * 120);
    }
    await nap(4000);
    say(`${name} survived`);
  };
  await go('overview', '/cook/r-gnocchi');
  useCookStore.setState({
    cooks: {
      'r-gnocchi': { step: 2, rounds: {}, serves: 4, finished: [1], timers: [], readyAt: null, at: Date.now() },
    } as never,
  });
  await go('cooking', '/cook/r-gnocchi');
  await go('recipe', '/recipe/r-gnocchi');
  for (let i = 0; i < TIMES; i += 1) {
    say(`cards ${i}`);
    showCards(true);
    await nap(150 + (i % 6) * 80);
    showCards(false);
    await nap(100);
  }
  await nap(12000);
  say('cards survived');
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
                presentation: 'fullScreenModal',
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
          <Cards />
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
