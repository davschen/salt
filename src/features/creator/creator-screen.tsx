import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Lock, LockOpen } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ME, useCreator, useCreatorRecipes, useMe } from '@/data';
import { useSignedIn } from '@/lib/use-signed-in';
import { Avatar, Badge, Button, Divider, IconButton, MediaTile, Text } from '@/ui';

/**
 * Creator page: their header and follow/subscribe actions over a two-column grid of their
 * recipes, each opening the recipe page.
 */
export function CreatorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const guard = useSignedIn();
  const me = useMe();
  const { data: creator } = useCreator(id);
  const { data: recipes = [] } = useCreatorRecipes(id);

  if (!creator) return null;

  const following = me.following.includes(id);
  const subscribed = me.subscriptions.includes(id);

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }}>
      <IconButton
        icon={ArrowLeft}
        label="Back"
        variant="secondary"
        className="ml-5"
        onPress={() => router.back()}
      />

      <View className="gap-3 px-5 pt-4 pb-5">
        <Avatar name={creator.name} size="xl" />
        <Text variant="title">{creator.name}</Text>
        {creator.bio ? <Text tone="muted">{creator.bio}</Text> : null}
        <Text variant="caption" tone="subtle">
          {`${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} · ${creator.subscribers} subscribers`}
        </Text>

        {id === ME.id ? null : (
          // Subscribing includes following, so a subscriber sees one control. Subscribe shows only
          // once the creator has something paid to offer.
          <View className="flex-row gap-2 pt-1">
            {subscribed ? (
              <Button
                size="sm"
                variant="secondary"
                label="Subscribed"
                onPress={() => router.push(`/subscribe/${id}`)}
              />
            ) : (
              <>
                <Button
                  size="sm"
                  label={following ? 'Following' : 'Follow'}
                  accessibilityState={{ selected: following }}
                  variant={following ? 'primary' : 'secondary'}
                  onPress={guard(() => me.toggle('following', id))}
                />
                {recipes.some((r) => r.access === 'paid') ? (
                  <Button
                    size="sm"
                    label={`Subscribe · $${creator.price}/month`}
                    onPress={guard(() => router.push(`/subscribe/${id}`))}
                  />
                ) : null}
              </>
            )}
          </View>
        )}
      </View>

      <Divider />

      {recipes.length === 0 ? (
        <Text tone="muted" className="px-5 pt-5">
          No recipes yet.
        </Text>
      ) : (
        <View className="flex-row flex-wrap gap-0.5">
          {recipes.map((recipe) => (
            <MediaTile
              key={recipe.id}
              hue={recipe.media.hue}
              title={recipe.title}
              badge={
                recipe.access === 'paid' ? (
                  <Badge label="Paid" icon={Lock} />
                ) : (
                  <Badge label="Free" tone="dark" icon={LockOpen} />
                )
              }
              onPress={() => router.push(`/recipe/${recipe.id}`)}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
