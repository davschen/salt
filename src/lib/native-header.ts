import type { NativeStackNavigationOptions } from 'expo-router';
import type { ReactElement } from 'react';
import { Platform } from 'react-native';
import { useCSSVariable } from 'uniwind';

/** Header titles: Instrument Serif caps, like `title` text but sized for a bar. */
const TITLE_FONT = 'InstrumentSerif_400Regular';
const TITLE_SIZE = 26;

/** Sans header titles (collections and other names people type): Inter semibold, as typed. */
const SANS_FONT = 'Inter_600SemiBold';
const SANS_SIZE = 17;

/** A screen title as the native header shows it (serif titles are always caps). */
export const headerTitle = (title: string) => title.toUpperCase();

/**
 * The native header for an ordinary pushed screen: the system back button (chevron only) in
 * our text colour, and a serif title. They float: the page scrolls under them, into its own blur (`Page`), so iOS's
 * is off. `solid`: on the screen's background, for a page that doesn't scroll or isn't ours.
 */
export function useNativeHeader(solid = false): NativeStackNavigationOptions {
  const text = useCSSVariable('--color-text') as string;
  const background = useCSSVariable('--color-background') as string;
  return {
    headerShown: true,
    headerBackButtonDisplayMode: 'minimal',
    headerTintColor: text,
    headerShadowVisible: false,
    ...(solid
      ? { headerStyle: { backgroundColor: background } }
      : { headerTransparent: true, scrollEdgeEffects: { top: 'hidden' } }),
    // Native headers take a font name, not a class: this is the `font-display` token's font.
    // eslint-disable-next-line no-restricted-syntax
    headerTitleStyle: { fontFamily: TITLE_FONT, fontSize: TITLE_SIZE, color: text },
  };
}

/** The native header over full-screen video: transparent, no title, a light back button. */
export function useVideoHeader(): NativeStackNavigationOptions {
  const onVideo = useCSSVariable('--color-on-glass-dark') as string;
  return {
    headerShown: true,
    headerTransparent: true,
    headerTitle: '',
    // Or a screen with a title of its own drawing shows its file's name while that draws nothing.
    title: '',
    headerBackButtonDisplayMode: 'minimal',
    headerTintColor: onVideo,
    headerShadowVisible: false,
  };
}

/** Header title style for a name people typed (a collection): our sans, not caps. */
export function useSansHeaderTitle(): NativeStackNavigationOptions['headerTitleStyle'] {
  const text = useCSSVariable('--color-text') as string;
  // Native headers take a font name, not a class: this is the `font-label` token's font.
  // eslint-disable-next-line no-restricted-syntax
  return { fontFamily: SANS_FONT, fontSize: SANS_SIZE, color: text };
}

/**
 * A button in the header: `NativeIconButton` or a `native` Menu. They bring their own glass, dark over
 * video, so the one iOS puts under everything in a header (light under a light ✕) is turned off.
 */
export const barItem = (side: 'Left' | 'Right', element: ReactElement) =>
  Platform.OS === 'ios'
    ? {
        [`unstable_header${side}Items`]: () => [
          { type: 'custom', element, hidesSharedBackground: true },
        ],
      }
    : { [`header${side}`]: () => element };
