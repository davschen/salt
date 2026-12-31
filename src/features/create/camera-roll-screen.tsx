import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, live, logEvent } from '@/data';
import {
  Button,
  Icon,
  NativeIconButton,
  OnVideo,
  Placeholder,
  Text,
  toast,
  TopBlur,
  useTileWidth,
} from '@/ui';

import { timecode } from '@/lib/chapters';
import { Page, TAIL, useBlurIn } from '@/lib/page';
import { dropVideo, keepVideo } from '@/lib/drafts';
import { tooLong } from '../../../supabase/functions/_shared/longest';
import { useDraft, type Clip } from './draft-store';
import { useVideoLibrary, videoFile, type LibraryVideo } from './use-video-library';

/** The row with the title and the way back, 8 under the clock. */
const BAR = 46;
/** Where the videos begin: 8 under it. */
const useGalleryEdge = () => useSafeAreaInsets().top + BAR + 16;

/** Said at once, before anything is read or sent. */
const sayTooLong = () =>
  toast('Videos can be up to 10 minutes. Trim it in Photos, then pick it again.');

/** How long the phone took to hand over a video. From the picker that includes choosing one. */
const got = (from: 'gallery' | 'picker', began: number, seconds: number) =>
  logEvent('info', 'gallery', `video from the ${from}`, { ms: Date.now() - began, seconds });

const SAMPLE_FILE = require('../../../assets/sample/clip.mp4') as number;

/** Sample camera roll for tests and the web preview: how long each is, in seconds. */
const SAMPLE_ROLL = [204, 48, 372, 95, 611, 27, 150, 263, 81, 430, 66];

/**
 * New recipe, step 1: pick the video from your library, newest first, like Instagram and TikTok.
 * The first visit asks for access: with "Limit Access" only the videos you picked show, and
 * Manage changes that selection; with no access you can still choose one video with the system
 * picker. Sits to the left of Home in the tab pager, so back points right. `active` is false
 * until the page is first shown, so the access prompt never appears on launch.
 */
export function CameraRollScreen({
  onClose,
  active = true,
}: {
  onClose?: () => void;
  active?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const edge = useGalleryEdge();
  const library = useVideoLibrary(live && active);
  const close = onClose ?? (() => router.back());
  const choose = (clip: Clip) => {
    if (tooLong(clip.duration)) return sayTooLong();
    useDraft.getState().start(clip);
    router.push('/create/overview');
  };

  // A library video can take a moment to become a file (iCloud download, edits applied), so the
  // next screen opens first.
  const pick = async (video: LibraryVideo) => {
    if (tooLong(video.duration)) return sayTooLong();
    const draft = useDraft.getState();
    draft.prepare();
    router.push('/create/overview');
    try {
      const began = Date.now();
      const uri = await videoFile(video.id);
      got('gallery', began, video.duration);
      if (!useDraft.getState().preparing) return dropVideo(uri);
      draft.start({ uri, duration: video.duration || 60, library: video.id });
      useDraft.getState().startUpload();
    } catch (e) {
      logEvent('error', 'gallery', errorText(e));
      if (!useDraft.getState().preparing) return; // closed meanwhile
      draft.reset();
      router.back();
    }
  };

  // The phone may need a while for a picked video (it's still in iCloud), with no progress to show. So the next screen opens first, and the
  // picker opens over it: when the picker closes you are already there.
  const browse = async () => {
    const draft = useDraft.getState();
    draft.prepare();
    router.push('/create/overview');
    await new Promise((done) => setTimeout(done, 400)); // let the screen finish sliding in
    let asset: ImagePicker.ImagePickerAsset | null = null;
    const began = Date.now();
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        // The file as it is, like the gallery's: converting it first took longer than sending it.
        videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      });
      asset = result.canceled ? null : result.assets[0];
    } catch {
      asset = null;
    }
    if (!useDraft.getState().preparing) return; // left the screen meanwhile
    const seconds = (asset?.duration ?? 0) / 1000;
    if (!asset || tooLong(seconds)) {
      draft.reset();
      router.back();
      if (asset) sayTooLong();
      return;
    }
    got('picker', began, seconds);
    const uri = await keepVideo(asset.uri).catch((e: unknown) => {
      logEvent('error', 'gallery', errorText(e));
      return asset.uri;
    });
    if (!useDraft.getState().preparing) return dropVideo(uri);
    // Found again in the library if a draft's own copy goes.
    const library = Platform.OS === 'ios' && asset.assetId ? `ph://${asset.assetId}` : undefined;
    draft.start({ uri, duration: seconds || 60, library });
    useDraft.getState().startUpload();
  };

  return (
    <View className="flex-1 bg-background">
      {live ? (
        <LibraryGallery library={library} onPick={pick} onChooseOne={browse} />
      ) : (
        <Page edge={edge}>
          <Text variant="label" tone="muted" className="px-5 pt-2 pb-3">
            Recents
          </Text>
          <View className="flex-row flex-wrap gap-0.5">
            <BrowseTile onPress={browse} />
            {/* A real 12-second file, so the film strip's frames can be checked on the
                  simulator (the iOS screenshot run picks it). */}
            <Tile
              label="Sample video with frames, 0:12"
              duration={12}
              onPress={() =>
                void Asset.fromModule(SAMPLE_FILE)
                  .downloadAsync()
                  .then((a) => choose({ uri: a.localUri ?? a.uri, duration: 12 }))
              }
            />
            {SAMPLE_ROLL.map((duration, i) => (
              <Tile
                key={i}
                label={`Sample video, ${timecode(duration)}`}
                duration={duration}
                onPress={() => choose({ duration })}
              />
            ))}
          </View>
        </Page>
      )}
      {/* Floating: the videos go under it (`TopBlur`). */}
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 flex-row items-center justify-between px-3"
        style={{ top: insets.top + 8, height: BAR }}>
        <View className="w-12" />
        <Text variant="label">New recipe</Text>
        <NativeIconButton
          symbol="chevron.forward"
          icon={ChevronRight}
          label="Back to Home"
          onPress={close}
        />
      </View>
    </View>
  );
}

/** One video in the grid: a 9:16 picture with its length in the corner. */
function Tile({
  label,
  duration,
  onPress,
  children,
}: {
  label: string;
  duration: number;
  onPress: () => void;
  /** The picture; none for sample videos. */
  children?: React.ReactNode;
}) {
  const tile = useTileWidth(3);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: tile }}>
      {/* Its length is light: so is what shows under it before the picture comes. */}
      <OnVideo>
        <View className="aspect-[9/16] w-full overflow-hidden bg-secondary">
          <Placeholder />
          {children}
          <View className="absolute right-1.5 bottom-1.5">
            <Text variant="badge" tone="on-glass-dark">
              {timecode(duration)}
            </Text>
          </View>
        </View>
      </OnVideo>
    </Pressable>
  );
}

/** The first tile: a plus that opens the system's video picker (all your videos). */
function BrowseTile({ onPress }: { onPress: () => void }) {
  const tile = useTileWidth(3);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Browse all videos"
      onPress={onPress}
      style={{ width: tile }}>
      {/* Size and centring live on a plain View: native ignores aspect ratio on a pressable. */}
      <View className="aspect-[9/16] w-full items-center justify-center border border-surface-subtle bg-surface">
        <Icon icon={Plus} size={28} />
      </View>
    </Pressable>
  );
}

/** The real library, by access: asking, all, limited (with Manage) or denied (Settings). */
export function LibraryGallery({
  library,
  onPick,
  onChooseOne,
}: {
  library: ReturnType<typeof useVideoLibrary>;
  onPick: (video: LibraryVideo) => void;
  onChooseOne: () => void;
}) {
  const insets = useSafeAreaInsets();
  const edge = useGalleryEdge();
  const { access, videos } = library;
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const blurred = useBlurIn(y);

  if (access === 'asking') return null;

  if (access === 'denied') {
    return (
      <View className="flex-1 items-center justify-center gap-3 px-8">
        <Text variant="heading" className="text-center">
          Allow access to your videos
        </Text>
        <Text tone="muted" className="text-center">
          Salt shows your videos here so you can pick one for a recipe. You can also choose a single
          video without giving access.
        </Text>
        <View className="gap-2.5 self-stretch pt-2">
          <Button label="Open Settings" size="lg" onPress={library.openSettings} />
          <Button label="Choose a video" size="lg" variant="secondary" onPress={onChooseOne} />
        </View>
      </View>
    );
  }

  const head = (
    <View style={{ paddingTop: edge }}>
      {access === 'limited' ? (
        <View className="flex-row items-center gap-3 px-5 pt-2 pb-3">
          <Text variant="caption" tone="muted" className="flex-1">
            Salt can see only the videos you picked.
          </Text>
          <Button
            label="Manage"
            size="sm"
            variant="secondary"
            onPress={() => void library.manage()}
          />
        </View>
      ) : (
        <Text variant="label" tone="muted" className="px-5 pt-2 pb-3">
          Recents
        </Text>
      )}
    </View>
  );
  return (
    <>
      {videos.length === 0 ? (
        <View className="gap-6">
          {/* The list's own gap to its first row is 2; here it's the group's. */}
          <View className="-mb-6">{head}</View>
          <BrowseTile onPress={onChooseOne} />
          <Text tone="muted" className="px-5">
            {access === 'limited'
              ? 'No videos picked yet. Tap Manage to choose some.'
              : 'No videos on this phone yet.'}
          </Text>
        </View>
      ) : (
        <Animated.FlatList
          onScroll={onScroll}
          ListHeaderComponent={head}
          ListHeaderComponentStyle={{ marginBottom: -2 }}
          // The plus comes first, as in the sample gallery.
          data={[null, ...videos]}
          keyExtractor={(v) => v?.id ?? 'browse'}
          numColumns={3}
          columnWrapperStyle={{ gap: 2 }}
          contentContainerStyle={{ gap: 2, paddingBottom: insets.bottom + 24 }}
          scrollIndicatorInsets={{ top: edge }}
          renderItem={({ item }) =>
            item === null ? (
              <BrowseTile onPress={onChooseOne} />
            ) : (
              <Tile
                label={`Video, ${timecode(item.duration)}`}
                duration={item.duration}
                onPress={() => onPick(item)}>
                <Image
                  source={{ uri: item.thumb }}
                  contentFit="cover"
                  recyclingKey={item.id}
                  accessible={false}
                  transition={150}
                  style={{ position: 'absolute', inset: 0 }}
                />
              </Tile>
            )
          }
        />
      )}
      <TopBlur height={edge + TAIL} style={blurred} />
    </>
  );
}
