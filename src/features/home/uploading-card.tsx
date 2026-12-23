import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { View } from 'react-native';

import type { PendingUpload, Recipe } from '@/data';
import { Avatar, Button, OnVideo, ProgressBar, Text, Thumb } from '@/ui';

/**
 * Your recipe while its video is still uploading (only you see it): the feed card with the
 * video's preview blurred, "Uploading…" and the percent across the top, and a thin white strip
 * filling under them. If it failed, Try again carries on.
 */
export function UploadingCard({ recipe, upload }: { recipe: Recipe; upload: PendingUpload }) {
  const percent = Math.round(upload.progress * 100);
  return (
    <View>
      <OnVideo>
        <View className="aspect-[4/5] w-full overflow-hidden bg-background">
          {upload.preview ? (
            <Image
              source={upload.preview}
              style={{ position: 'absolute', inset: 0 }}
              contentFit="cover"
              accessible={false}
            />
          ) : (
            <Thumb poster={recipe.media.poster} hue={recipe.media.hue} />
          )}
          <BlurView
            pointerEvents="none"
            tint="dark"
            intensity={50}
            style={{ position: 'absolute', inset: 0 }}
          />
          <View className="h-11 flex-row items-center justify-between bg-glass-dark px-5">
            <Text variant="label">{upload.failed ? 'Upload failed' : 'Uploading…'}</Text>
            {upload.failed ? null : (
              <Text variant="label" className="tabular-nums">
                {`${percent}%`}
              </Text>
            )}
          </View>
          {upload.failed ? (
            <View className="flex-1 items-center justify-center pb-11">
              <Button variant="secondary" label="Try again" onPress={upload.retry} />
            </View>
          ) : (
            <ProgressBar strip fraction={upload.progress} label={`Uploading ${recipe.title}`} />
          )}
        </View>
      </OnVideo>
      <View className="gap-1 px-5 pt-2">
        <View className="h-11 flex-row items-center gap-2">
          <Avatar name={recipe.creator.name} size="xs" />
          <Text variant="label" numberOfLines={1} className="shrink">
            {recipe.creator.name}
          </Text>
        </View>
        <Text variant="title">{recipe.title}</Text>
      </View>
    </View>
  );
}
