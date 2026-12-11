import '@/global.css';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useCSSVariable, useUniwind } from 'uniwind';

import { restoreAppearance } from '@/lib/appearance';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_700Bold,
    Manrope_800ExtraBold,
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
    <ThemeProvider
      value={{
        ...(isDark ? DarkTheme : DefaultTheme),
        colors: { ...(isDark ? DarkTheme : DefaultTheme).colors, background },
      }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }} />
    </ThemeProvider>
  );
}
