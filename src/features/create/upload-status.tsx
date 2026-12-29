import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FINE } from '@/data';
import { useWeak } from '@/lib/weak-line';
import { Skeleton, Text } from '@/ui';

import type { Upload } from './draft-store';
import { askingBox } from './new-video';

/**
 * While the phone gets the picked video ready: the page that comes next (`Place` "asking", with
 * `AskRecipe` and its Skip), each part a block that shimmers. No words: only a screen reader hears what it is.
 */
export function PreparingSkeleton({ under }: { under: number }) {
  const insets = useSafeAreaInsets();
  const { radius, ...box } = askingBox(useWindowDimensions(), under);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Preparing your video"
      className="flex-1 bg-background">
      <Skeleton className="absolute" style={{ ...box, borderRadius: radius }} />
      <View className="items-center gap-2 px-5 pt-6" style={{ marginTop: box.top + box.height }}>
        <Line className="h-7.5 w-70" bar="h-5" />
        <View>
          <Line className="h-5.5 w-72 items-center" bar="h-3.5" />
          <Line className="h-5.5 w-60 self-center" bar="h-3.5" />
        </View>
        <View className="flex-row gap-2 pt-2">
          <Skeleton className="h-9 w-30 rounded-full" />
          <Skeleton className="h-9 w-16 rounded-full" />
        </View>
      </View>
      <View className="flex-1" />
      <View className="px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <Skeleton className="h-13.5 rounded-full" />
      </View>
    </View>
  );
}
/** A line of words: as high as the line, the block as high as its letters. */
const Line = ({ className, bar }: { className: string; bar: string }) => (
  <View className={`justify-center ${className}`}>
    <Skeleton className={`w-full rounded-full ${bar}`} />
  </View>
);

/**
 * Over the video only if the upload failed: tap to try again. While it uploads nothing shows;
 * it runs in the background and Publish waits for it (with its own progress).
 */
export function UploadBar({ upload, onRetry }: { upload: Upload | null; onRetry: () => void }) {
  const insets = useSafeAreaInsets();
  const failed = upload !== null && !upload.id && upload.failed;
  const weak = useWeak(failed ? upload.line : FINE);
  if (!failed) return null;
  const full = weak?.is === 'full';
  return (
    <Pressable
      accessibilityRole={full ? 'text' : 'button'}
      accessibilityLabel={full ? weak.line : `${weak?.line ?? 'Upload failed.'} Retry`}
      disabled={full}
      onPress={onRetry}
      className="absolute inset-x-5 rounded-md bg-glass-dark px-3 py-2"
      style={{ top: insets.top + 56 }}>
      <Text variant="badge" tone="on-glass-dark">
        {upload.limited
          ? 'That’s a lot of videos for one day. Try again tomorrow'
          : full
            ? weak.line
            : weak
              ? `${weak.line} Tap to try again`
              : 'Upload failed. Tap to try again'}
      </Text>
    </Pressable>
  );
}
