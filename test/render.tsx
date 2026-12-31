import { QueryClientProvider } from '@tanstack/react-query';
import { useSound } from '@/lib/sound';
import { renderRouter, type RenderRouterOptions } from 'expo-router/testing-library';
import type { ComponentType, ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ME, useMe } from '@/data';
import { queryClient } from '@/data/cache';
import { SAMPLE_RECIPES } from '@/data/sample';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/**
 * The app's own query cache (so the `me` store's cache updates show, as in the app), emptied
 * before each render so cached reads never leak between tests.
 */
function Providers({ children }: { children: ReactNode }) {
  const client = queryClient;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={metrics}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Renders the app's real routes with Expo Router's test router. Pass the routes a test needs,
 * e.g. { 'recipe/[id]': RecipeFeed, index: () => null }, and the starting URL. Async: await it.
 */
function freshCache() {
  queryClient.clear();
  queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity, staleTime: 0 } });
}

export function renderRoutes(
  routes: Record<string, ComponentType>,
  initialUrl = '/',
  options: RenderRouterOptions = {},
) {
  freshCache();
  return renderRouter(routes, { initialUrl, wrapper: Providers, ...options });
}

/** `renderRoutes` with these recipes loaded already, for tests on a pretend clock. */
export function renderLoaded(
  routes: Record<string, ComponentType>,
  initialUrl: string,
  ids: string[],
) {
  freshCache();
  for (const r of SAMPLE_RECIPES)
    if (ids.includes(r.id)) queryClient.setQueryData(['recipe', r.id], r);
  return renderRouter(routes, { initialUrl, wrapper: Providers });
}

/** Viewer state back to signed in with nothing liked, followed, subscribed or planned. */
export function resetMe() {
  useSound.setState({ browsing: true, cooking: false });
  // setSettings writes the sample price and trial in sample mode.
  Object.assign(ME, {
    price: 5,
    subscribers: 0,
    trialDays: undefined,
    feePercent: undefined,
    feeUntil: undefined,
    emailOnPublish: undefined,
  });
  useMe.setState({
    id: ME.id,
    signedIn: true,
    name: 'You',
    liked: [],
    following: [],
    subscriptions: [],
    paying: {},
    leavingOn: null,
    declined: [],
    unpaid: [],
    subscribedBefore: [],
    emailsOff: [],
    newsOff: [],
    quiet: [],
    linked: {},
    ending: {},
    payoutsReady: false,
    payoutsMissing: [],
    calendar: [],
  });
}
