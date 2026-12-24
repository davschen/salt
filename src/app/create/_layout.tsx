import { Stack } from 'expo-router';

import { useVideoHeader } from '@/lib/native-header';

export default function CreateLayout() {
  const videoHeader = useVideoHeader();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="overview" options={{ ...videoHeader, gestureEnabled: false }} />
      <Stack.Screen name="step" options={videoHeader} />
      {/* Its own header: this one isn't over video. */}
      <Stack.Screen name="thumbnail" options={{ headerShown: true }} />
      <Stack.Screen
        name="preview"
        options={({ route }) => {
          const { over, fade } = (route.params ?? {}) as { over?: string; fade?: string };
          // Over the new recipe, whose video grows into it; or, with less motion, a fade.
          if (over)
            return { headerShown: false, presentation: 'transparentModal', animation: 'none' };
          return fade ? { ...videoHeader, animation: 'fade' } : videoHeader;
        }}
      />
    </Stack>
  );
}
