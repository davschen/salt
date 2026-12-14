import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, Text } from '@/ui';

import type { Upload } from './draft-store';

/** A progress bar: `fraction` null slides back and forth (no progress to report). */
function Bar({ fraction, onVideo = false }: { fraction: number | null; onVideo?: boolean }) {
  const track = onVideo ? 'bg-glass-dark-subtle' : 'bg-secondary-strong';
  const fill = onVideo ? 'bg-on-glass-dark' : 'bg-text';
  const [slide] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const indeterminate = fraction === null;

  useEffect(() => {
    if (!indeterminate) return;
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(
        Animated.timing(slide, { toValue: 1, duration: 1200, useNativeDriver: true }),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [indeterminate, slide]);

  return (
    <View
      className={`h-1 overflow-hidden rounded-full ${track}`}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {indeterminate ? (
        <Animated.View
          className={`h-1 w-1/3 rounded-full ${fill}`}
          style={{
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-width / 3, width],
                }),
              },
            ],
          }}
        />
      ) : (
        <View
          className={`h-1 rounded-full ${fill}`}
          style={{ width: `${Math.round(fraction * 100)}%` }}
        />
      )}
    </View>
  );
}

/**
 * The chapters screen while the phone prepares the picked video: the screen's shape in skeleton
 * blocks, with a progress bar over where the video will be.
 */
export function PreparingSkeleton() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View className="flex-1 bg-background">
      <View className="flex-1 items-center justify-center bg-secondary">
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Preparing your video"
          className="w-48 gap-2">
          <Text variant="label" tone="muted" className="text-center">
            Preparing your video
          </Text>
          <Bar fraction={null} />
        </View>
      </View>
      <View className="absolute inset-x-0 px-5" style={{ top: insets.top + 8 }}>
        <IconButton
          icon={ArrowLeft}
          label="Back"
          variant="secondary"
          onPress={() => router.back()}
        />
      </View>
      <View className="gap-3 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="gap-2 px-5">
          <View className="h-3.5 w-16 rounded-full bg-secondary" />
          <View className="h-4 w-60 rounded-full bg-secondary" />
        </View>
        <View className="mx-5 h-5 w-48 rounded-full bg-secondary" />
        <View className="mt-6 ml-[50%] h-12 rounded-sm bg-secondary" />
        <View className="flex-row items-center justify-between px-5">
          <View className="h-3.5 w-20 rounded-full bg-secondary" />
          <View className="h-9 w-24 rounded-full bg-secondary" />
        </View>
      </View>
    </View>
  );
}

/** Over the video while it uploads: "Uploading 42%" and a bar; tap to retry if it failed. */
export function UploadBar({ upload, onRetry }: { upload: Upload | null; onRetry: () => void }) {
  const insets = useSafeAreaInsets();
  if (!upload || upload.id) return null;
  const percent = Math.round(upload.progress * 100);
  return (
    <Pressable
      accessibilityRole={upload.failed ? 'button' : 'progressbar'}
      accessibilityLabel={upload.failed ? 'Upload failed. Retry' : `Uploading video, ${percent}%`}
      accessibilityValue={upload.failed ? undefined : { min: 0, max: 100, now: percent }}
      disabled={!upload.failed}
      onPress={onRetry}
      className="absolute inset-x-5 gap-1.5 rounded-md bg-glass-dark px-3 py-2"
      style={{ top: insets.top + 56 }}>
      <Text variant="badge" tone="on-glass-dark">
        {upload.failed ? 'Upload failed. Tap to try again' : `Uploading video · ${percent}%`}
      </Text>
      {upload.failed ? null : <Bar fraction={upload.progress} onVideo />}
    </Pressable>
  );
}
