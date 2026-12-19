import { useRouter } from 'expo-router';
import { Bookmark, ChevronRight, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe, useRecipes, type Folder } from '@/data';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { Button, Divider, Icon, Sheet, SkeletonGrid, Text, Thumb, useTileWidth } from '@/ui';

/**
 * Saves tab: Collections as profile-style rows (name + chevron → collection grid), then All, a
 * strict two-column grid of video thumbnails only. Saving always lands in All; collections group
 * saves. An empty state explains both when nothing is saved yet.
 */
export function SavesScreen() {
  const insets = useSafeAreaInsets();
  const tile = useTileWidth(2);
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
          <Text variant="label" tone="muted" className="px-5 pt-4 pb-0.5">
            Collections
          </Text>
          {folders.map((f, i) => (
            <View key={f.id}>
              {i > 0 ? <RowDivider /> : null}
              <CollectionRow folder={f} onPress={() => router.push(`/saves/${f.id}`)} />
            </View>
          ))}
          {folders.length > 0 ? <RowDivider /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New collection"
            onPress={() => setNaming(true)}
            className="min-h-14 flex-row items-center gap-3.5 px-5">
            <Text className="flex-1" tone="muted">
              New collection
            </Text>
            <Icon icon={Plus} size={20} tone="muted" />
          </Pressable>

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

/** Profile-style row: collection name, optional count, chevron. */
function CollectionRow({ folder, onPress }: { folder: Folder; onPress: () => void }) {
  const n = folder.recipes.length;
  const countLabel = `${n} ${n === 1 ? 'recipe' : 'recipes'}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${folder.name}, ${countLabel}`}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3.5 px-5">
      <Text className="flex-1" numberOfLines={1}>
        {folder.name}
      </Text>
      <Text tone="subtle">{countLabel}</Text>
      <Icon icon={ChevronRight} size={20} />
    </Pressable>
  );
}

/** Between collection rows: subtle, inset like profile. */
function RowDivider() {
  return <View className="mx-5 h-px bg-background-subtle" />;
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
  const placeholder = useCSSVariable('--color-text-subtle') as string;
  const [name, setName] = useState('');
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      await createFolder(name);
      setName('');
      onClose();
    } catch {
      setWhy("Couldn't make the collection. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="New collection">
      <View className="gap-3 px-5 pt-1">
        <Text variant="heading">New collection</Text>
        <View>
          <Divider />
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setWhy('');
            }}
            placeholder="Weeknight dinners"
            placeholderTextColor={placeholder}
            maxLength={40}
            autoFocus
            accessibilityLabel="Collection name"
            onSubmitEditing={() => name.trim() && void create()}
            className="py-3 font-body text-body text-text"
          />
          <Divider />
        </View>
        {why ? (
          <Text variant="label" tone="muted">
            {why}
          </Text>
        ) : null}
        <Button
          size="lg"
          label="Create collection"
          disabled={!name.trim()}
          loading={busy}
          onPressDisabled={() => setWhy('Name the collection first')}
          onPress={() => void create()}
        />
      </View>
    </Sheet>
  );
}
