import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, SampleMedia, Text } from '@/ui';

import { timecode } from '@/lib/chapters';
import { useDraft, type Clip } from './draft-store';

/** Stand-in camera roll until we read the real one: [duration in seconds, hue]. */
const SAMPLE_ROLL: [number, number][] = [
  [204, 0],
  [48, 25],
  [372, -20],
  [95, 40],
  [611, -35],
  [27, 15],
  [150, 60],
  [263, -10],
  [81, 30],
  [430, -50],
  [66, 10],
];

/**
 * New recipe, step 1: pick the video. Like Instagram and TikTok it opens on your recent videos;
 * the "+" tile opens the full picker. Comes in from the left of Home, so back points right.
 */
export function CameraRollScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const choose = (clip: Clip) => {
    useDraft.getState().start(clip);
    router.push('/create/chapters');
  };

  // The phone takes a while to prepare a picked video (download from iCloud, convert to 1080p),
  // with no progress to show. So the chapters screen opens first, showing a skeleton, and the
  // picker opens over it: when the picker closes you are already there.
  const browse = async () => {
    const draft = useDraft.getState();
    draft.prepare();
    router.push('/create/chapters');
    await new Promise((done) => setTimeout(done, 400)); // let the screen finish sliding in
    let asset: ImagePicker.ImagePickerAsset | null = null;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        quality: 1,
        // 1080p: full quality on a phone screen, and far smaller than the original to upload.
        videoExportPreset: ImagePicker.VideoExportPreset.H264_1920x1080,
      });
      asset = result.canceled ? null : result.assets[0];
    } catch {
      asset = null;
    }
    if (!useDraft.getState().preparing) return; // left the screen meanwhile
    if (!asset) {
      draft.reset();
      router.back();
      return;
    }
    draft.start({ uri: asset.uri, duration: (asset.duration ?? 0) / 1000 || 60, hue: 0 });
    useDraft.getState().startUpload();
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-row items-center justify-between px-3 pb-2">
        <View className="w-9" />
        <Text variant="label">New recipe</Text>
        <IconButton
          icon={ChevronRight}
          label="Back to Home"
          iconSize={24}
          onPress={() => router.back()}
        />
      </View>
      <Text variant="label" tone="muted" className="px-5 pt-2 pb-3">
        Recents
      </Text>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View className="flex-row flex-wrap gap-0.5">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Browse all videos"
            onPress={browse}
            className="w-[32.9%]">
            {/* Size and centring live on a plain View: native ignores aspect ratio on a pressable. */}
            <View className="aspect-[9/16] w-full items-center justify-center border border-surface-subtle bg-surface">
              <Icon icon={Plus} size={28} />
            </View>
          </Pressable>
          {SAMPLE_ROLL.map(([duration, hue], i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Sample video, ${timecode(duration)}`}
              onPress={() => choose({ duration, hue })}
              className="w-[32.9%]">
              <View className="aspect-[9/16] w-full overflow-hidden bg-secondary">
                <SampleMedia hue={hue} />
                <View className="absolute right-1.5 bottom-1.5">
                  <Text variant="badge" tone="on-glass-dark">
                    {timecode(duration)}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
        <Text variant="caption" tone="subtle" className="px-5 pt-3">
          Sample clips. The + opens your videos.
        </Text>
      </ScrollView>
    </View>
  );
}
