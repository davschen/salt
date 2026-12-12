import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe, useRecipes } from '@/data';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { Button, Divider, SampleMedia, Text } from '@/ui';

/**
 * Saves tab: the header with how many recipes you've saved, then a two-column grid of saved
 * recipe tiles that open the recipe; a short empty state when nothing is saved yet.
 */
export function SavesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const saved = useMe((m) => m.saved);
  const { data: recipes = [] } = useRecipes(saved);
  const count = saved.length;

  return (
    <View className="flex-1 bg-background">
      <View className="px-5 pb-4" style={{ paddingTop: insets.top + 16 }}>
        <Text variant="title">Saves</Text>
        <Text variant="caption" tone="subtle">
          {count} {count === 1 ? 'recipe' : 'recipes'}
        </Text>
      </View>

      <Divider />

      {count === 0 ? (
        <View className="gap-3 px-5 pt-6">
          <Text variant="subheading">Nothing saved yet</Text>
          <Text tone="muted">Tap the bookmark on any recipe to keep it here.</Text>
          <Button
            label="Browse recipes"
            size="sm"
            variant="secondary"
            className="self-start"
            onPress={() => router.navigate('/')}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}>
          <View className="flex-row flex-wrap gap-0.5">
            {recipes.map((recipe) => (
              <Pressable
                key={recipe.id}
                accessibilityRole="button"
                accessibilityLabel={recipe.title}
                onPress={() => router.push(`/recipe/${recipe.id}`)}
                className="w-[49.85%]">
                <View className="aspect-[4/5] w-full overflow-hidden bg-secondary">
                  <SampleMedia hue={recipe.media.hue} />
                </View>
                <View className="gap-0.5 px-3 pt-2 pb-4">
                  <Text variant="label" numberOfLines={2}>
                    {recipe.title}
                  </Text>
                  <Text variant="caption" tone="subtle" numberOfLines={1}>
                    {recipe.creator.name}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
