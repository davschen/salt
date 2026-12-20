import { Check, Plus } from 'lucide-react-native';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useRecipes, type Folder } from '@/data';
import { Icon, Text, Thumb } from '@/ui';

/** Two cards a row with the page margins (20) and a 12 gap: the Saves page and the save drawer. */
export function useCardWidth() {
  const { width } = useWindowDimensions();
  return Math.floor((width - 40 - 12) / 2);
}

/**
 * A collection as a card: a square cover of up to four of its recipes' frames (a 2×2 mosaic;
 * empty slots show the plain fill), then its name and count. In the save drawer `selected`
 * says whether the recipe is in it: a check in the cover's corner, like a checkbox.
 */
export function CollectionCard({
  folder,
  width,
  onPress,
  selected,
}: {
  folder: Folder;
  width: number;
  onPress: () => void;
  /** Save drawer only: whether the recipe being saved is in this collection. */
  selected?: boolean;
}) {
  const { data: recipes = [] } = useRecipes(folder.recipes.slice(0, 4));
  const n = folder.recipes.length;
  const countLabel = `${n} ${n === 1 ? 'recipe' : 'recipes'}`;
  const half = (width - 2) / 2;
  const picking = selected !== undefined;
  return (
    <Pressable
      accessibilityRole={picking ? 'checkbox' : 'button'}
      accessibilityState={picking ? { checked: selected } : undefined}
      accessibilityLabel={`${folder.name}, ${countLabel}`}
      onPress={onPress}
      style={{ width }}
      className="gap-2">
      <View
        className="flex-row flex-wrap gap-0.5 overflow-hidden rounded-md bg-secondary"
        style={{ height: width }}>
        {[0, 1, 2, 3].map((i) => {
          const r = recipes[i];
          return (
            <View
              key={i}
              className="overflow-hidden bg-secondary"
              style={{ width: half, height: half }}>
              {r ? <Thumb poster={r.media.poster} hue={r.media.hue} /> : null}
            </View>
          );
        })}
        {picking ? (
          <View
            className={`absolute top-2 right-2 h-6 w-6 items-center justify-center rounded-full border ${
              selected ? 'border-action-subtle bg-action' : 'border-secondary-strong bg-secondary'
            }`}>
            {selected ? <Icon icon={Check} size={16} tone="on-action" /> : null}
          </View>
        ) : null}
      </View>
      <View className="gap-0.5">
        <Text variant="label" numberOfLines={1}>
          {folder.name}
        </Text>
        <Text variant="caption" tone="subtle">
          {countLabel}
        </Text>
      </View>
    </Pressable>
  );
}

/** The last card: a plus, then "New collection". */
export function NewCollectionCard({ width, onPress }: { width: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New collection"
      onPress={onPress}
      style={{ width }}
      className="gap-2">
      <View
        className="items-center justify-center rounded-md border border-surface-subtle bg-surface"
        style={{ height: width }}>
        <Icon icon={Plus} size={28} tone="muted" />
      </View>
      <Text variant="label" tone="muted">
        New collection
      </Text>
    </Pressable>
  );
}
