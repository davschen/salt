import '@/global.css';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useCSSVariable, useUniwind } from 'uniwind';

import { CreatorScreen, FollowFlow } from '@/features/creator';
import { AskName, GreetFromLink } from '@/features/auth';
import { CalendarFlow } from '@/features/calendar';
import { ContinueBar, CookAlarm, CookNotices } from '@/features/cook';
import { NewsFlow } from '@/features/news';
import { PayoutsFlow } from '@/features/payouts';
import { PageLive } from '@/features/profile';
import { CommentsFlow, RecipeLayers } from '@/features/recipe';
import { useMe, DataProvider, reportCrash, watchOnline } from '@/data';
import { restoreAppearance } from '@/lib/appearance';
import { cameFromLink } from '@/lib/first-start';
import { useToastPlace } from '@/lib/layout';
import { useNativeHeader, useVideoHeader } from '@/lib/native-header';
import { OverPage, type OverPageProps } from '@/lib/over-page';
import { useLayers, useOvers } from '@/lib/recipe-layer';
import { SafetyFlow } from '@/lib/safety-sheet';
import { ToastHost } from '@/ui';

SplashScreen.preventAutoHideAsync();

/** Opened by a link or a notification, a screen has Home under it: there's always a way back. A browser has its own. */
export const unstable_settings = Platform.OS === 'web' ? {} : { anchor: '(tabs)' };

/** Screens that are always dark (video), so the status bar stays light on them. */
const ALWAYS_DARK = /^\/(recipe\/|cook\/|welcome)/;
/** The same page in the tabs, for somebody who isn't signed in. */
const DARK_SIGNED_OUT = /^\/(profile|gallery)$/;

/** A creator's page over a video (`over-page.ts`). */
const theirPage = (props: OverPageProps) => <CreatorScreen {...props} />;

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
  // A creator's page over it: a page like any other.
  const paged = useOvers((s) => {
    const over = s.pages.findLast((o) => o.state === 'there' && o.away !== 'away');
    return over?.n ?? 0;
  });
  const video = useLayers((s) => s.layers.some((l) => l.n > paged && l.state === 'open'));
  const signedIn = useMe((m) => m.signedIn);
  const dark = ALWAYS_DARK.test(pathname) || (!signedIn && DARK_SIGNED_OUT.test(pathname));
  /** The clock's color: light on dark. */
  const light = isDark || ((playing || dark) && (!paged || video));
  const header = useNativeHeader();
  const solidHeader = useNativeHeader(true);
  const videoHeader = useVideoHeader();

  useEffect(() => {
    void reportCrash();
    watchOnline();
  }, []);

  useEffect(() => {
    restoreAppearance().finally(() => setThemeRestored(true));
  }, []);

  // The first start of somebody from a creator's page: the opening screen stays until their welcome is up.
  const [greet, setGreet] = useState<boolean>();
  useEffect(() => {
    void cameFromLink().then(setGreet);
  }, []);

  const ready = fontsLoaded && themeRestored && greet !== undefined;

  useEffect(() => {
    if (ready && !greet) SplashScreen.hideAsync();
  }, [ready, greet]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <DataProvider>
        <OverPage.Provider value={theirPage}>
          <ThemeProvider
            value={{
              ...(isDark ? DarkTheme : DefaultTheme),
              colors: { ...(isDark ? DarkTheme : DefaultTheme).colors, background },
            }}>
            {/* The recipe player and cook mode are always dark, whatever the app's mode. */}
            <StatusBar
              style={isDark || ((playing || dark) && (!paged || video)) ? 'light' : 'dark'}
            />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: background },
                // On iOS each screen of the stack sets the status bar; this follows the app's mode.
                statusBarStyle: light ? 'light' : 'dark',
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
                  // A copy of a creator's page has a clock like any page.
                  ...(route.params &&
                    'page' in route.params && {
                      statusBarStyle: isDark ? ('light' as const) : ('dark' as const),
                    }),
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
              <Stack.Screen name="payouts" options={{ ...solidHeader, title: 'PAYOUTS' }} />
              <Stack.Screen name="subscribers" options={{ ...header, title: 'YOUR SUBSCRIBERS' }} />
              <Stack.Screen name="emails" options={{ ...header, title: 'WHAT YOU GET' }} />
              <Stack.Screen
                name="help-and-terms"
                options={{ ...header, title: 'HELP AND TERMS' }}
              />
              <Stack.Screen name="blocked" options={{ ...header, title: 'BLOCKED PEOPLE' }} />
              <Stack.Screen name="reports" options={{ ...header, title: 'REPORTS' }} />
              <Stack.Screen name="import" options={{ ...header, title: 'IMPORT PAYING FANS' }} />
            </Stack>
            {greet ? <GreetFromLink /> : null}
            <RecipeLayers />
            <CalendarFlow />
            <CommentsFlow />
            <AskName />
            <PageLive />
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
        </OverPage.Provider>
      </DataProvider>
    </GestureHandlerRootView>
  );
}

/** Of its own, so that only the toast is drawn again when its place changes. */
const Toasts = () => <ToastHost above={useToastPlace()} />;
