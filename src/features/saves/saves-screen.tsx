import { useRouter } from 'expo-router';
import { Bookmark } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMe, useRecipes } from '@/data';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { Button, Divider, Icon, SkeletonGrid, Text, Thumb, useTileWidth } from '@/ui';

import { CollectionCard, NewCollectionCard, useCardWidth } from './collection-card';
import { NameSheet } from './name-sheet';

/**
 * Saves tab: Collections as cards (a 2×2 mosaic of their recipes, name and count; + New), then
 * All, a strict two-column grid of video thumbnails only. Saving always lands in All; collections group
 * saves. An empty state explains both when nothing is saved yet.
 */
export function SavesScreen() {
  const insets = useSafeAreaInsets();
  const tile = useTileWidth(2);
  // Collection cards: two across inside the page margins (20), 12 apart.
  const card = useCardWidth();
  const router = useRouter();
  const saved = useMe((m) => m.saved);
  const folders = useMe((m) => m.folders);
  const { data: loaded } = useRecipes(saved);
  const recipes = loaded ?? [];
  const [naming, setNaming] = useState(false);
  const count = saved.length;

  return (
    <View className="flex-1 bg-background">
      {/* The title sits where the name does on Profile; the counts close under it. */}
      <View className="gap-1 px-5 pb-4" style={{ paddingTop: insets.top + 68 }}>
        <Text variant="title">Saves</Text>
        <Text tone="muted">
          {count} {count === 1 ? 'recipe' : 'recipes'}
          {folders.length
            ? ` · ${folders.length} ${folders.length === 1 ? 'collection' : 'collections'}`
            : ''}
        </Text>
      </View>
      <Divider />

      {count === 0 && folders.length === 0 ? (
        <Empty onBrowse={() => router.navigate('/')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}>
          <Text variant="label" tone="muted" className="px-5 pt-4 pb-3">
            Collections
          </Text>
          <View className="flex-row flex-wrap gap-3 px-5 pb-5">
            {folders.map((f) => (
              <CollectionCard
                key={f.id}
                folder={f}
                width={card}
                onPress={() => router.push(`/saves/${f.id}`)}
              />
            ))}
            <NewCollectionCard width={card} onPress={() => setNaming(true)} />
          </View>

          <Divider />
          <Text variant="label" tone="muted" className="px-5 pt-4 pb-3">
            All
          </Text>
          {count === 0 ? (
            <NothingSaved />
          ) : !loaded ? (
            <SkeletonGrid count={Math.min(count, 6)} />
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
      )}
      <NewCollectionSheet open={naming} onClose={() => setNaming(false)} />
    </View>
  );
}

/** All, before anything is saved (collections exist but are empty). */
function NothingSaved() {
  return (
    <View className="items-center gap-1.5 px-10 py-10">
      <Icon icon={Bookmark} size={28} tone="subtle" />
      <Text variant="subheading" className="pt-1.5 text-center">
        No saved recipes yet
      </Text>
      <Text tone="muted" className="text-center">
        Tap the bookmark on any recipe and it shows up here.
      </Text>
    </View>
  );
}

function Empty({ onBrowse }: { onBrowse: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 px-10 pb-24">
      <View className="h-16 w-16 items-center justify-center rounded-full border border-secondary-subtle bg-secondary">
        <Icon icon={Bookmark} size={28} />
      </View>
      <View className="items-center gap-1.5">
        <Text variant="heading" className="text-center">
          Keep recipes for later
        </Text>
        <Text tone="muted" className="text-center">
          Tap the bookmark on any recipe and it lands here. Sort saves into collections like
          Weeknight dinners.
        </Text>
      </View>
      <Button label="Find recipes" onPress={onBrowse} />
    </View>
  );
}

function NewCollectionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createFolder = useMe((m) => m.createFolder);
  return (
    <NameSheet
      open={open}
      onClose={onClose}
      title="New collection"
      action="Create collection"
      failure="Couldn't make the collection. Try again."
      onSave={async (name) => {
        await createFolder(name);
      }}
    />
  );
}
