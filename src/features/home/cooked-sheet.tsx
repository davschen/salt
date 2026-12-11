import { View } from 'react-native';

import { useCooks, type Recipe } from '@/data';
import { timeAgo } from '@/lib/time';
import { Avatar, Divider, Sheet, Text } from '@/ui';

import { SamplePhoto } from './sample-media';

/**
 * Who cooked it: everyone who finished the recipe in cook mode, with when; people who posted a
 * photo come first, with a thumbnail of it.
 */
export function CookedSheet({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  const { data: cooks = [], isLoading } = useCooks(recipe?.id ?? null);
  const count = recipe?.cookCount ?? 0;
  return (
    <Sheet open={recipe !== null} onClose={onClose} label="Who cooked it">
      <View className="gap-1 px-5 pb-3">
        <Text variant="subheading">{count ? `${count} cooked it` : 'No one yet'}</Text>
        <Text variant="caption" tone="subtle">
          {recipe?.title}. Photos first.
        </Text>
      </View>
      <Divider />
      {count === 0 ? (
        <Text tone="muted" className="px-5 py-4">
          {"Finish this recipe in cook mode and you'll be the first here."}
        </Text>
      ) : isLoading ? null : (
        cooks.map((c, i) => (
          <View key={c.id}>
            {i > 0 ? <Divider strength="subtle" /> : null}
            <View className="flex-row items-center gap-3 px-5 py-3">
              <Avatar name={c.name} size="sm" />
              <View className="flex-1">
                <Text variant="label">{c.name}</Text>
                <Text variant="caption" tone="subtle">
                  {timeAgo(c.cookedAt)}
                </Text>
              </View>
              {c.photo ? (
                <View className="h-16 w-13 overflow-hidden rounded-sm">
                  <SamplePhoto />
                </View>
              ) : null}
            </View>
          </View>
        ))
      )}
      <Text variant="caption" tone="subtle" className="px-5 pt-2">
        Sample people.
      </Text>
    </Sheet>
  );
}
