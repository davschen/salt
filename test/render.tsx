import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderRouter, type RenderRouterOptions } from 'expo-router/testing-library';
import type { ComponentType, ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ME, useMe } from '@/data';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** Fresh data cache and providers for each test, so cached reads never leak between tests. */
function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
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
export function renderRoutes(
  routes: Record<string, ComponentType>,
  initialUrl = '/',
  options: RenderRouterOptions = {},
) {
  return renderRouter(routes, { initialUrl, wrapper: Providers, ...options });
}

/** Viewer state back to signed in with nothing liked, followed, subscribed or planned. */
export function resetMe() {
  // setPricing writes the sample price and trial in sample mode.
  Object.assign(ME, { price: 5, trialDays: undefined, feePercent: undefined, feeUntil: undefined });
  useMe.setState({
    id: ME.id,
    signedIn: true,
    name: 'You',
    liked: [],
    following: [],
    subscriptions: [],
    subscribedBefore: [],
    ending: {},
    payoutsReady: false,
    calendar: [],
  });
}
