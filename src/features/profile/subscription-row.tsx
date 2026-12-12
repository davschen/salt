import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useCreator, useMe } from '@/data';
import { Avatar, Button, Text } from '@/ui';

/** A creator you subscribe to, with their monthly price and a Cancel button. */
export function SubscriptionRow({ creatorId }: { creatorId: string }) {
  const router = useRouter();
  const { data: creator } = useCreator(creatorId);
  const unsubscribe = useMe((m) => m.unsubscribe);

  if (!creator) return null;

  return (
    <View className="flex-row items-center gap-3 py-2">
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${creator.name}'s page`}
        onPress={() => router.push(`/creator/${creatorId}`)}
        className="flex-1 flex-row items-center gap-3">
        <Avatar name={creator.name} size="sm" />
        <View className="flex-1">
          <Text variant="label">{creator.name}</Text>
          <Text variant="caption" tone="subtle">{`$${creator.price}/month`}</Text>
        </View>
      </Pressable>
      <Button label="Cancel" size="sm" variant="secondary" onPress={() => unsubscribe(creatorId)} />
    </View>
  );
}
