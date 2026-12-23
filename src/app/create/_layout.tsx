import { Stack } from 'expo-router';

import { useNativeHeader, useVideoHeader } from '@/lib/native-header';

export default function CreateLayout() {
  const header = useNativeHeader();
  const videoHeader = useVideoHeader();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="chapters" options={{ ...videoHeader, gestureEnabled: false }} />
      <Stack.Screen name="recipe" options={{ ...header, title: '', gestureEnabled: false }} />
      <Stack.Screen name="details" options={{ ...header, title: '' }} />
    </Stack>
  );
}
