import '@/global.css';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useCSSVariable, useUniwind } from 'uniwind';

import { DataProvider } from '@/data';
import { restoreAppearance } from '@/lib/appearance';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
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
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }}>
            <Stack.Screen name="(tabs)" />
            {/* New recipe comes in from the left, like swiping right from Home. */}
            <Stack.Screen name="create" options={{ animation: 'slide_from_left' }} />
          </Stack>
        </ThemeProvider>
      </DataProvider>
    </GestureHandlerRootView>
  );
}
