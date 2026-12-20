import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe } from '@/data';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { useSaveFlow } from '@/lib/save-flow';
import { Button, haptic, Sheet, Text } from '@/ui';

import { CollectionCard, NewCollectionCard, useCardWidth } from './collection-card';
import { NameForm } from './name-sheet';

/**
 * Mounted once at the root: the "Saved to All" bar after saving, and the Save to collection
 * drawer (your collections as the Saves page's cards). State: `@/lib/save-flow`.
 */
export function SaveFlow() {
  const insets = useSafeAreaInsets();
  const shadow = useCSSVariable('--shadow-overlay') as string | undefined;
  const { recipeId, bar, drawer, openDrawer, close } = useSaveFlow();

  // The bar goes away by itself after a few seconds.
  useEffect(() => {
    if (!bar) return;
    const t = setTimeout(() => useSaveFlow.setState({ bar: false }), 4000);
    return () => clearTimeout(t);
  }, [bar, recipeId]);

  return (
    <>
      {bar ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 items-center px-5"
          style={{ bottom: insets.bottom + TAB_BAR_CLEARANCE }}>
          <View
            accessibilityLiveRegion="polite"
            className="w-full flex-row items-center justify-between rounded-full border border-secondary-subtle bg-secondary py-1.5 pr-1.5 pl-5"
            style={{ boxShadow: shadow }}>
            <Text variant="label">Saved to All</Text>
            <Button label="Add to collection" size="sm" onPress={() => openDrawer()} />
          </View>
        </View>
      ) : null}
      <Sheet open={drawer} onClose={close} label="Save to collection">
        {recipeId ? <FolderPicker recipeId={recipeId} /> : null}
      </Sheet>
    </>
  );
}

/**
 * Your collections as the Saves page's cards: tap one to put the recipe in it or take it out.
 * New collection names one right here (Cancel goes back), then puts the recipe in it.
 */
function FolderPicker({ recipeId }: { recipeId: string }) {
  const folders = useMe((m) => m.folders);
  const toggleInFolder = useMe((m) => m.toggleInFolder);
  const createFolder = useMe((m) => m.createFolder);
  const card = useCardWidth();
  const [naming, setNaming] = useState(false);

  if (naming)
    return (
      <NameForm
        title="New collection"
        action="Create"
        failure="Couldn't make the collection. Try again."
        onSave={async (name) => {
          const id = await createFolder(name);
          toggleInFolder(id, recipeId);
        }}
        onDone={() => setNaming(false)}
        onCancel={() => setNaming(false)}
      />
    );

  return (
    <View className="gap-1 pt-1">
      <Text variant="heading" className="px-5">
        Save to collection
      </Text>
      <Text tone="muted" className="px-5">
        {"It's in All. Add it to collections too."}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-3 px-5 pt-4">
        {folders.map((f) => (
          <CollectionCard
            key={f.id}
            folder={f}
            width={card}
            selected={f.recipes.includes(recipeId)}
            onPress={() => {
              haptic('select');
              toggleInFolder(f.id, recipeId);
            }}
          />
        ))}
        <NewCollectionCard width={card} onPress={() => setNaming(true)} />
      </ScrollView>
    </View>
  );
}
