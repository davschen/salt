import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe, useRecipes } from '@/data';
import { headerTitle } from '@/lib/native-header';
import { ConfirmButton, Divider, SkeletonGrid, Text, Thumb, useTileWidth } from '@/ui';

/** /saves/[id]: one collection's recipes as a two-column thumbnail grid. */
export function FolderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const tile = useTileWidth(2);
  const router = useRouter();
  const folder = useMe((m) => m.folders.find((f) => f.id === id));
  const deleteFolder = useMe((m) => m.deleteFolder);
  const { data: loaded } = useRecipes(folder?.recipes ?? []);
  const recipes = loaded ?? [];
  const n = folder?.recipes.length ?? 0;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: headerTitle(folder?.name ?? 'Collection') }} />
      <View className="px-5 pt-1 pb-4">
        <Text variant="caption" tone="subtle">
          {n} {n === 1 ? 'recipe' : 'recipes'}
        </Text>
      </View>
      <Divider />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {n === 0 ? (
          <Text tone="muted" className="px-5 pt-6">
            Nothing here yet. After you save a recipe, tap Add to collection, or press and hold its
            bookmark.
          </Text>
        ) : !loaded ? (
          <SkeletonGrid count={Math.min(n, 6)} />
        ) : (
          <View className="flex-row flex-wrap gap-0.5">
            {recipes.map((recipe) => (
              <Pressable
                key={recipe.id}
                accessibilityRole="button"
                accessibilityLabel={recipe.title}
                onPress={() => router.push(`/recipe/${recipe.id}`)}
                style={{ width: tile }}>
                <View className="aspect-[4/5] w-full overflow-hidden bg-secondary">
                  <Thumb poster={recipe.media.poster} hue={recipe.media.hue} />
                </View>
              </Pressable>
            ))}
          </View>
        )}
        {folder ? (
          <View className="px-5 pt-8">
            <ConfirmButton
              label="Delete collection"
              confirmLabel="Tap again to delete"
              variant="danger"
              className="self-start"
              onConfirm={() => {
                deleteFolder(folder.id);
                router.back();
              }}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
