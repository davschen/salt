import { Stack } from 'expo-router';

import { useVideoHeader } from '@/lib/native-header';

export default function CreateLayout() {
  const videoHeader = useVideoHeader();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="overview" options={{ ...videoHeader, gestureEnabled: false }} />
      <Stack.Screen name="step" options={videoHeader} />
      <Stack.Screen
        name="preview"
        options={({ route }) =>
          // Over the new recipe, whose video grows into it.
          (route.params as { over?: string } | undefined)?.over
            ? { headerShown: false, presentation: 'transparentModal', animation: 'none' }
            : videoHeader
        }
      />
    </Stack>
  );
}
