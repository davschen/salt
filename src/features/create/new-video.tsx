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
/** A phone's own shape, until a picture says otherwise. */
const PHONE = 9 / 16;

/**
 * The video of a new recipe. It's one player the whole way through, which glides from place to
 * place. Silent until you turn the sound on. At the top, a tap or a pull grows it into the preview
 * (`grown`): this same view all the way, which the preview only puts its words on.
 *
 * The video itself never changes size: it's as big as on the full screen and only scaled,
 * inside a frame that crops it. Resizing a native video on every frame closed the app on the owner's iPhone
 * (2026-12-23), so nothing here animates a width or a height.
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
  const whole = { width: Math.max(width, height * shape), height: Math.max(height, width / shape) };
  const scrim = useCSSVariable('--color-scrim') as string;
  const asking = { width: Math.min(width * 0.66, 300), height: height * 0.4 };
  const box = {
    asking: { ...asking, top: under, left: (width - asking.width) / 2, radius: 20 },
    typing: { width: 64, height: 80, top: under, left: 20, radius: 8 },
    top: { width, height: height * TALL, top: 0, left: 0, radius: 0 },
  }[place];
  // Full width in the shape it has while asking, which covers the other two.
  const full = (asking.height * width) / asking.width;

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
    if (!top)
      return { borderRadius: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    const y = scrollY.get();
    const back =
      Math.max(0, y) * sizeAt(travel, grown.get(), scrollY.get()) -
      Math.max(0, -y) -
      pushAt(travel, pushed.get(), scrollY.get());
    const scale = loose.scale.get();
    return {
      borderRadius: Math.min(28, (1 - scale) * 200) / scale,
      transform: [{ translateX: loose.x.get() }, { translateY: back + loose.y.get() }, { scale }],
    };
  });
  // Where it is on there: its own place, or on its way to all of it.
  const frame = useAnimatedStyle(() => {
    const g = top ? sizeAt(travel, grown.get(), scrollY.get()) : 0;
    const to = (from: number, all: number) => from + (all - from) * g;
    return {
      borderRadius: (to(r.get(), 0) * width) / w.get(),
      transform: [
        { translateX: to(x.get(), width / 2) - width / 2 },
        { translateY: to(y.get(), height / 2) - full / 2 },
        { scaleX: to(w.get(), width) / width },
        { scaleY: to(h.get(), height) / full },
      ],
    };
  });
  // Covers the frame at any size, and undoes the frame's stretch so the picture keeps its shape.
  const inside = useAnimatedStyle(() => {
    const g = top ? sizeAt(travel, grown.get(), scrollY.get()) : 0;
    const wide = w.get() + (width - w.get()) * g;
    const high = h.get() + (height - h.get()) * g;
    const scale = Math.max(wide / whole.width, high / whole.height);
    return {
      transform: [{ scaleX: (scale * width) / wide }, { scaleY: (scale * full) / high }],
    };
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
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', top: 0, left: 0, width, height, overflow: 'hidden' },
            stage,
          ]}>
          <Animated.View
            style={[
              { position: 'absolute', top: 0, left: 0, width, height: full, overflow: 'hidden' },
              frame,
            ]}>
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: (width - whole.width) / 2,
                  top: (full - whole.height) / 2,
                  ...whole,
                },
                inside,
              ]}>
              <Video player={clip.player} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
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
