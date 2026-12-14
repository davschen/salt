import { useRouter } from 'expo-router';
import { Bookmark, FolderPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe, useRecipes, type Folder } from '@/data';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { Button, Divider, Icon, SampleMedia, Sheet, Text } from '@/ui';

/**
 * Saves tab: folders on top (each a 2×2 cover of its newest recipes, plus a New folder tile),
 * then All, a two-column grid of video thumbnails only (no titles). Saving always lands in All;
 * folders group saves. An empty state explains both when nothing is saved yet.
 */
export function SavesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const saved = useMe((m) => m.saved);
  const folders = useMe((m) => m.folders);
  const { data: recipes = [] } = useRecipes(saved);
  const [naming, setNaming] = useState(false);
  const hues = new Map(recipes.map((r) => [r.id, r.media.hue]));
  const count = saved.length;

  return (
    <View className="flex-1 bg-background">
      <View className="gap-1.5 px-5 pb-4" style={{ paddingTop: insets.top + 16 }}>
        <Text variant="title">Saves</Text>
        <Text variant="caption" tone="subtle">
          {count} {count === 1 ? 'recipe' : 'recipes'}
          {folders.length
            ? ` · ${folders.length} ${folders.length === 1 ? 'folder' : 'folders'}`
            : ''}
        </Text>
      </View>
      <Divider />

      {count === 0 && folders.length === 0 ? (
        <Empty onBrowse={() => router.navigate('/')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}>
          <Text variant="label" tone="muted" className="px-5 pt-4 pb-3">
            Folders
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-3 px-5 pb-5">
            {folders.map((f) => (
              <FolderTile
                key={f.id}
                folder={f}
                hues={f.recipes.flatMap((id) => (hues.has(id) ? [hues.get(id) as number] : []))}
                onPress={() => router.push(`/saves/${f.id}`)}
              />
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New folder"
              onPress={() => setNaming(true)}
              className="w-32 gap-2">
              <View className="aspect-square w-full items-center justify-center rounded-md border border-secondary-subtle bg-secondary">
                <Icon icon={FolderPlus} size={24} tone="muted" />
              </View>
              <Text variant="label">New folder</Text>
            </Pressable>
          </ScrollView>
          <Divider />
          <Text variant="label" tone="muted" className="px-5 pt-4 pb-3">
            All
          </Text>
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
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
      <NewFolderSheet open={naming} onClose={() => setNaming(false)} />
    </View>
  );
}

/** A folder: a 2×2 cover of its newest recipes (one fills it when it has only one), name, count. */
function FolderTile({
  folder,
  hues,
  onPress,
}: {
  folder: Folder;
  hues: number[];
  onPress: () => void;
}) {
  const n = folder.recipes.length;
  const cover = hues.slice(0, 4);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${folder.name}, ${n} ${n === 1 ? 'recipe' : 'recipes'}`}
      onPress={onPress}
      className="w-32 gap-2">
      <View className="aspect-square w-full flex-row flex-wrap overflow-hidden rounded-md border border-secondary-subtle bg-secondary">
        {cover.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <Icon icon={Bookmark} size={24} tone="subtle" />
          </View>
        ) : cover.length === 1 ? (
          <View className="h-full w-full">
            <SampleMedia hue={cover[0]} />
          </View>
        ) : (
          cover.map((hue, i) => (
            <View key={i} className="h-1/2 w-1/2">
              <SampleMedia hue={hue} />
            </View>
          ))
        )}
      </View>
      <View className="gap-0.5">
        <Text variant="label" numberOfLines={1}>
          {folder.name}
        </Text>
        <Text variant="caption" tone="subtle">
          {n} {n === 1 ? 'recipe' : 'recipes'}
        </Text>
      </View>
    </Pressable>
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
          Tap the bookmark on any recipe and it lands here. Sort saves into folders like Weeknight
          dinners.
        </Text>
      </View>
      <Button label="Find recipes" onPress={onBrowse} />
    </View>
  );
}

function NewFolderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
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
      setWhy("Couldn't make the folder. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label="New folder">
      <View className="gap-3 px-5 pt-1">
        <Text variant="heading">New folder</Text>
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
            accessibilityLabel="Folder name"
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
          label="Create folder"
          disabled={!name.trim()}
          loading={busy}
          onPressDisabled={() => setWhy('Name the folder first')}
          onPress={() => void create()}
        />
      </View>
    </Sheet>
  );
}
