import { LinearGradient } from 'expo-linear-gradient';
import { Volume2, VolumeX } from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated as Fade,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { logEvent } from '@/data';
import { frameAt, insideAt, looseAt, lowerAt, wholeOf } from '@/lib/flight';
import { FlyingVideo } from '@/lib/flying-video';
import { phoneCorner } from '@/lib/phone-corners';
import {
  grown,
  loose,
  pushAt,
  pushed,
  scrollY,
  settle,
  sizeAt,
  TALL,
  usePreview,
} from '@/lib/preview';
import { useClip, type Clip, type ClipPlayback } from '@/lib/use-clip';
import { haptic, Icon, OnVideo, Video } from '@/ui';

/** Where the video is: in the middle while you're asked for the recipe, a thumbnail beside the
 * keyboard, or across the top. */
export type Place = 'asking' | 'typing' | 'top';
const GLIDE = 450;
/** Its place while you're asked for the recipe, which `PreparingSkeleton` keeps for it. */
export const askingBox = (screen: { width: number; height: number }, under: number) => {
  const width = Math.min(screen.width * 0.66, 300);
  return {
    width,
    height: screen.height * 0.4,
    top: under,
    left: (screen.width - width) / 2,
    radius: 20,
  };
};
/** A phone's own shape, until a picture says otherwise. */
const PHONE = 9 / 16;

/**
 * The video of a new recipe. It's one player the whole way through, which glides from place to
 * place. Silent until you turn the sound on. At the top, a tap or a pull grows it into the preview
 * (`grown`): this same view all the way, which the preview only puts its words on.
 */
export function NewVideo({
  clip: video,
  place,
  under,
  picture,
  onOpen,
  children,
}: {
  clip: Clip;
  place: Place;
  /** The header's height, which it stays clear of until it's at the top. */
  under: number;
  /** A picture from it, for its shape. */
  picture?: string;
  /** Tapped, at the top. */
  onOpen: () => void;
  /** On the video, along its bottom. */
  children?: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const [muted, setMuted] = useState(true);
  const clip = useClip(video, { autoplay: true, loop: true, muted });
  useHoldsPlace(clip);
  // Coming back from a step, whose sound may have stopped it.
  const { player } = clip;
  useFocusEffect(useCallback(() => player?.play(), [player]));
  useEffect(() => usePreview.setState({ player }), [player]);
  useEffect(() => {
    settle();
    scrollY.set(0);
    return settle;
  }, []);
  const [shape, setShape] = useState(PHONE);
  useEffect(() => {
    if (picture)
      Image.getSize(
        picture,
        (w, h) => h && setShape(w / h),
        () => {},
      );
  }, [picture]);
  /** As big as it is on the full screen, which it covers. */
  const screen = { width, height };
  const whole = wholeOf(shape, screen);
  const corner = phoneCorner(screen);
  const scrim = useCSSVariable('--color-scrim') as string;
  const box = {
    asking: askingBox(screen, under),
    typing: { width: 64, height: 80, top: under, left: 20, radius: 8 },
    top: { width, height: height * TALL, top: 0, left: 0, radius: 0 },
  }[place];
  const w = useGlide(box.width);
  const h = useGlide(box.height);
  const x = useGlide(box.left + box.width / 2);
  const y = useGlide(box.top + box.height / 2);
  const r = useGlide(box.radius);
  const top = place === 'top';
  const travel = height * (1 - TALL);
  const settled = usePreview((p) => p.settled);
  // The screen it moves on. It stays with the page as you scroll; on the way to the preview, and in
  // a bounce, it takes back what the page moves, so it ends up exactly on the phone's own screen.
  // And it's what's in your hand when you drag the preview to the right.
  const stage = useAnimatedStyle(() => {
    if (!top) return { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    const y = scrollY.get();
    const back =
      Math.max(0, y) * sizeAt(travel, grown.get(), scrollY.get()) -
      Math.max(0, -y) -
      pushAt(travel, pushed.get(), scrollY.get());
    return looseAt(loose.x.get(), back + loose.y.get(), loose.scale.get());
  });
  // Where it is on there: its own place, or on its way to all of it.
  const frame = useAnimatedStyle(() => {
    const spot = { x: x.get(), y: y.get(), w: w.get(), h: h.get(), r: r.get() };
    const g = top ? sizeAt(travel, grown.get(), scrollY.get()) : 0;
    // At rest it's simply the screen: its corners are the phone's to cut.
    const still = grown.get() === 1 && pushed.get() === 1;
    // And they stay its own while the page only bounces.
    return frameAt(g, spot, screen, still ? 0 : corner, top ? grown.get() : 0);
  });
  const lower = useAnimatedStyle(() => {
    const spot = { w: w.get(), h: h.get(), r: r.get() };
    const g = top ? sizeAt(travel, grown.get(), scrollY.get()) : 0;
    const still = grown.get() === 1 && pushed.get() === 1;
    return lowerAt(g, spot, screen, still ? 0 : corner, top ? grown.get() : 0);
  });
  const inside = useAnimatedStyle(() => {
    const g = top ? sizeAt(travel, grown.get(), scrollY.get()) : 0;
    return insideAt(g, { w: w.get(), h: h.get() }, screen, whole);
  });
  const onIt = useAnimatedStyle(() => ({
    opacity: top ? interpolate(grown.get(), [0, 0.3], [1, 0], 'clamp') : 1,
  }));
  const sound = () => {
    haptic('select');
    setMuted(!muted);
  };

  return (
    <View className="z-10" style={{ height: box.top + box.height }}>
      <OnVideo>
        {/* What the video leaves behind when you drag it off. */}
        {settled ? (
          <View className="absolute inset-x-0 top-0 bg-background" style={{ height: box.height }} />
        ) : null}
        <FlyingVideo
          {...{ screen, whole, stage, frame, lower, inside }}
          video={<Video player={clip.player} />}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            top ? 'Preview your video' : muted ? 'Play your video with sound' : 'Mute your video'
          }
          onPress={() => {
            if (!top) return sound();
            // Editing: the first tap only puts the keyboard away.
            if (Keyboard.isVisible()) return Keyboard.dismiss();
            onOpen();
          }}
          className="absolute overflow-hidden"
          style={{
            ...{ top: box.top, left: box.left, width: box.width, height: box.height },
            borderRadius: box.radius,
          }}>
          {/* What's on the video comes once the video is there. */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, onIt]}>
            <Arrive key={place} after={place === 'asking' ? 0 : GLIDE}>
              {children ? (
                <View pointerEvents="none" className="absolute inset-x-0 bottom-0">
                  <LinearGradient
                    colors={[`${scrim}00`, `${scrim}cc`]}
                    style={StyleSheet.absoluteFill}
                  />
                  {children}
                </View>
              ) : null}
            </Arrive>
          </Animated.View>
        </Pressable>
        {top && !children ? (
          <Animated.View
            className="absolute right-1 h-11 w-11"
            style={[{ top: box.height - 49 }, onIt]}>
            <Arrive after={GLIDE}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={muted ? 'Play your video with sound' : 'Mute your video'}
                onPress={sound}
                className="h-11 w-11 items-center justify-center">
                <View className="h-7.5 w-7.5 items-center justify-center rounded-full bg-scrim/40">
                  <Icon icon={muted ? VolumeX : Volume2} size={16} />
                </View>
              </Pressable>
            </Arrive>
          </Animated.View>
        ) : null}
      </OnVideo>
    </View>
  );
}

/**
 * The owner saw only the start of the video up here, over and over (2026-12-23), and nothing of ours
 * starts it over. So when it jumps back without having reached its end, it goes on from where it
 * was, and the app says so in its log.
 */
function useHoldsPlace({ time, duration, player, seek }: ClipPlayback) {
  const last = useRef(0);
  useEffect(() => {
    const before = last.current;
    last.current = time;
    // In the preview you may go anywhere.
    if (!player || grown.get() > 0 || time > 1 || before < time + 2) return;
    if (before > duration - 1.5) return;
    logEvent('info', 'video', 'the top video started over', { at: before, duration });
    seek(before);
  }, [time, duration, player, seek]);
}

/** A number that glides to where it's going, only when that changes. */
function useGlide(to: number): SharedValue<number> {
  const value = useSharedValue(to);
  useEffect(() => {
    value.set(withTiming(to, { duration: GLIDE }));
  }, [value, to]);
  return value;
}

/** Fades in after a while. */
function Arrive({ after, children }: { after: number; children: ReactNode }) {
  const [shown] = useState(() => new Fade.Value(after ? 0 : 1));
  useEffect(() => {
    if (after)
      Fade.timing(shown, {
        ...{ toValue: 1, duration: 180, delay: after - 100, useNativeDriver: true },
      }).start();
  }, [after, shown]);
  return <Fade.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>{children}</Fade.View>;
}
