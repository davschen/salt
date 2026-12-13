import '@/global.css';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useCSSVariable, useUniwind } from 'uniwind';

import { SaveFlow } from '@/features/saves';
import { DataProvider } from '@/data';
import { restoreAppearance } from '@/lib/appearance';

SplashScreen.preventAutoHideAsync();

/** Screens that are always dark (video), so the status bar stays light on them. */
const ALWAYS_DARK = /^\/(recipe|cook)\//;

export default function RootLayout() {
  const pathname = usePathname();
  const [fontsLoaded] = useFonts({
    InstrumentSerif_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const [themeRestored, setThemeRestored] = useState(false);
  const { theme } = useUniwind();
  const background = useCSSVariable('--color-background') as string;
  const isDark = theme === 'dark';

  useEffect(() => {
    restoreAppearance().finally(() => setThemeRestored(true));
  }, []);

  const ready = fontsLoaded && themeRestored;

  useEffect(() => {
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
          <StatusBar style={isDark || ALWAYS_DARK.test(pathname) ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: background },
              // On iOS each screen of the stack sets the status bar; this follows the app's mode.
              statusBarStyle: isDark ? 'light' : 'dark',
            }}>
            <Stack.Screen name="(tabs)" />
            {/* The recipe player and cook mode are always dark. */}
            <Stack.Screen name="recipe/[id]" options={{ statusBarStyle: 'light' }} />
            <Stack.Screen name="cook/[id]" options={{ statusBarStyle: 'light' }} />
            {/* New recipe comes in from the left, like swiping right from Home. */}
            <Stack.Screen name="create" options={{ animation: 'slide_from_left' }} />
          </Stack>
          <SaveFlow />
        </ThemeProvider>
      </DataProvider>
    </GestureHandlerRootView>
  );
}
