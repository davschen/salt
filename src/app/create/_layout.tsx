import { Stack } from 'expo-router';

import { useNativeHeader, useVideoHeader } from '@/lib/native-header';

export default function CreateLayout() {
  const header = useNativeHeader();
  const videoHeader = useVideoHeader();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="overview" options={{ ...header, title: '', gestureEnabled: false }} />
      <Stack.Screen name="step" options={videoHeader} />
      <Stack.Screen name="preview" options={videoHeader} />
    </Stack>
  );
}
