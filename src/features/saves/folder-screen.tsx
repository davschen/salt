import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe, useRecipes } from '@/data';
import { ConfirmButton, Divider, IconButton, MediaTile, Text } from '@/ui';

/** /saves/[id]: one folder's recipes as a grid, with a way to delete the folder. */
export function FolderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const folder = useMe((m) => m.folders.find((f) => f.id === id));
  const deleteFolder = useMe((m) => m.deleteFolder);
  const { data: recipes = [] } = useRecipes(folder?.recipes ?? []);
  const n = folder?.recipes.length ?? 0;

  return (
    <View className="flex-1 bg-background">
      <View className="gap-4 px-5 pb-4" style={{ paddingTop: insets.top + 12 }}>
        <IconButton
          icon={ArrowLeft}
          label="Back"
          variant="secondary"
          onPress={() => router.back()}
        />
        <View className="gap-1.5">
          <Text variant="title">{folder?.name ?? 'Folder'}</Text>
          <Text variant="caption" tone="subtle">
            {n} {n === 1 ? 'recipe' : 'recipes'}
          </Text>
        </View>
      </View>
      <Divider />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {n === 0 ? (
          <Text tone="muted" className="px-5 pt-6">
            Nothing here yet. After you save a recipe, tap Add to folder, or press and hold its
            bookmark.
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-0.5">
            {recipes.map((recipe) => (
              <MediaTile
                key={recipe.id}
                hue={recipe.media.hue}
                title={recipe.title}
                caption={recipe.creator.name}
                onPress={() => router.push(`/recipe/${recipe.id}`)}
              />
            ))}
          </View>
        )}
        {folder ? (
          <View className="px-5 pt-8">
            <ConfirmButton
              label="Delete folder"
              confirmLabel="Tap again to delete"
              variant="secondary"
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
