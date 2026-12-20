import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe, useRecipes } from '@/data';
import { useSansHeaderTitle } from '@/lib/native-header';
import { Divider, haptic, Menu, SkeletonGrid, Text, Thumb, useTileWidth } from '@/ui';

import { NameSheet } from './name-sheet';

/** /saves/[id]: one collection's recipes as a two-column thumbnail grid. */
export function FolderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const tile = useTileWidth(2);
  const router = useRouter();
  const folder = useMe((m) => m.folders.find((f) => f.id === id));
  const deleteFolder = useMe((m) => m.deleteFolder);
  const renameFolder = useMe((m) => m.renameFolder);
  const sans = useSansHeaderTitle();
  const [renaming, setRenaming] = useState(false);
  const confirmDelete = () =>
    folder &&
    Alert.alert(`Delete ${folder.name}?`, 'The recipes stay in your saves.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          haptic('warning');
          deleteFolder(folder.id);
          router.back();
        },
      },
    ]);
  const { data: loaded } = useRecipes(folder?.recipes ?? []);
  const recipes = loaded ?? [];
  const n = folder?.recipes.length ?? 0;

  return (
    <View className="flex-1 bg-background">
      {/* The name as typed, in our sans; ⋯ top right to rename or delete. */}
      <Stack.Screen
        options={{
          title: folder?.name ?? 'Collection',
          headerTitleStyle: sans,
          headerRight: folder
            ? () => (
                <Menu
                  variant="plain"
                  label="Collection options"
                  items={[
                    {
                      icon: Pencil,
                      symbol: 'pencil',
                      label: 'Rename',
                      onPress: () => setRenaming(true),
                    },
                    {
                      icon: Trash2,
                      symbol: 'trash',
                      label: 'Delete collection',
                      tone: 'danger',
                      onPress: confirmDelete,
                    },
                  ]}
                />
              )
            : undefined,
        }}
      />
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
      </ScrollView>
      {folder ? (
        <NameSheet
          open={renaming}
          onClose={() => setRenaming(false)}
          title="Rename collection"
          action="Save name"
          initial={folder.name}
          failure="Couldn't rename the collection. Try again."
          onSave={(name) => renameFolder(folder.id, name)}
        />
      ) : null}
    </View>
  );
}
