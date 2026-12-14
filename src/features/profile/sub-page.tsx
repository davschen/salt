import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Divider, IconButton, Text } from '@/ui';

/** A page pushed from Profile: back button, serif title, then the content. */
export function SubPage({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View className="flex-1 bg-background">
      <View className="gap-4 px-5 pb-4" style={{ paddingTop: insets.top + 12 }}>
        <IconButton
          icon={ArrowLeft}
          label="Back"
          variant="secondary"
          onPress={() => router.back()}
        />
        <Text variant="title">{title}</Text>
      </View>
      <Divider />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {children}
      </ScrollView>
    </View>
  );
}
