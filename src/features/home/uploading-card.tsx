import { View } from 'react-native';

import { retryUpload, type PendingUpload, type Recipe } from '@/data';
import { Button, ProgressBar, Text, Thumb } from '@/ui';

/**
 * Your recipe while its video is still uploading (only you see it): a small, faded post with
 * the upload's progress. If the upload failed, Try again sends the same file again.
 */
export function UploadingCard({ recipe, upload }: { recipe: Recipe; upload: PendingUpload }) {
  const percent = Math.round(upload.progress * 100);
  return (
    <View className="flex-row items-center gap-3 px-5">
      <View className="h-20 w-16 overflow-hidden rounded-sm bg-secondary opacity-60">
        <Thumb poster={recipe.media.poster} hue={recipe.media.hue} />
      </View>
      <View className="flex-1 gap-1.5">
        <View className="gap-0.5 opacity-60">
          <Text variant="label" numberOfLines={1}>
            {recipe.title}
          </Text>
          <Text variant="caption" tone="muted">
            {upload.failed ? 'Upload failed' : `Uploading video · ${percent}%`}
          </Text>
        </View>
        {upload.failed ? (
          <View className="items-start">
            <Button
              size="sm"
              variant="secondary"
              label="Try again"
              onPress={() => retryUpload(recipe.id)}
            />
          </View>
        ) : (
          <View className="opacity-60">
            <ProgressBar fraction={upload.progress} label={`Uploading ${recipe.title}`} />
          </View>
        )}
      </View>
    </View>
  );
}
