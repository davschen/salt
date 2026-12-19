import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useCreator, useCreatorRecipes, useMe } from '@/data';
import { useFollowFlow } from '@/lib/follow-flow';
import { Avatar, Button, Sheet, Text } from '@/ui';

/**
 * Mounted once at the root: after you follow a creator who has paid recipes, a drawer says
 * you're following and offers a subscription. "Not now" (or swiping it away) keeps the free
 * follow. State: `@/lib/follow-flow`.
 */
export function FollowFlow() {
  const { creatorId, close } = useFollowFlow();
  const id = creatorId ?? '';
  const router = useRouter();
  const subscribed = useMe((m) => m.subscriptions.includes(id));
  const { data: creator } = useCreator(id);
  const { data: recipes } = useCreatorRecipes(id);
  // Nothing paid means nothing to offer: the follow alone is enough.
  const offer = Boolean(creator && !subscribed && recipes?.some((r) => r.access === 'paid'));

  return (
    <Sheet open={creatorId !== null && offer} onClose={close} label="Subscribe">
      {creator ? (
        <View className="gap-3 px-5">
          <Avatar name={creator.name} size="lg" />
          <Text variant="heading">{`You're following ${creator.name}`}</Text>
          <Text tone="muted">
            Subscribe for every recipe, full videos and cook mode. Cancel anytime.
          </Text>
          <View className="gap-2 pt-2">
            <Button
              size="lg"
              label={`Subscribe · $${creator.price}/month`}
              onPress={() => {
                close();
                router.push(`/subscribe/${creator.id}`);
              }}
            />
            <Button size="lg" variant="secondary" label="Not now" onPress={close} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
