import { Stack } from 'expo-router';

import { useVideoHeader } from '@/lib/native-header';

export default function CreateLayout() {
  const videoHeader = useVideoHeader();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="overview" options={{ ...videoHeader, gestureEnabled: false }} />
      <Stack.Screen name="step" options={videoHeader} />
      <Stack.Screen name="preview" options={videoHeader} />
    </Stack>
  );
}
