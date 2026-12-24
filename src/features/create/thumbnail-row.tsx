import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Divider, Icon, Skeleton, Text, Thumb } from '@/ui';

import { useDraft } from './draft-store';
import { useThumbnail } from './thumbnail';
import type { Picture } from './use-pictures';

/** "Thumbnail" in a new recipe, with the one it has now. It opens while Salt is still choosing too. */
export function ThumbnailRow({
  pictureAt,
  onPress,
}: {
  pictureAt: (time: number) => Picture | undefined;
  onPress: () => void;
}) {
  const { at, choosing } = useThumbnail();
  const duration = useDraft((d) => d.clip?.duration ?? 0);
  const preview = useDraft((d) => d.preview?.uri);
  const picture = pictureAt(at ?? duration / 2);
  return (
    <View className="px-5">
      <Divider strength="subtle" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Thumbnail"
        accessibilityHint="Changes the picture people see first"
        onPress={onPress}
        className="min-h-14 flex-row items-center gap-3 py-2">
        <Text className="flex-1">Thumbnail</Text>
        <View className="h-10 w-8 overflow-hidden rounded-sm bg-secondary">
          {choosing && at === undefined ? (
            <Skeleton className="flex-1" />
          ) : (
            <Thumb poster={picture?.uri ?? preview} keep={false} iconSize={16} />
          )}
        </View>
        <Icon icon={ChevronRight} size={20} />
      </Pressable>
    </View>
  );
}
