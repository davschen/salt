import { LinearGradient } from 'expo-linear-gradient';
import { VideoView } from 'expo-video';
import { Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated as Fade, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { useClip, type Clip } from '@/lib/use-clip';
import { haptic, Icon, OnVideo, SampleMedia } from '@/ui';

/** Where the video is: in the middle while you're asked for the recipe, a thumbnail beside the
 * keyboard, or across the top. */
export type Place = 'asking' | 'typing' | 'top';
const GLIDE = 450;
/** How much of the screen's height it takes at the top. */
export const TALL = 0.5;

/**
 * The video of a new recipe. It's one player the whole way through, which glides from place to
 * place. Silent until tapped.
 *
 * The video itself never changes size: it's as wide as the screen and only scaled, inside a frame
 * that crops it. Resizing a native video on every frame closed the app on the owner's iPhone
 * (2026-12-23), so nothing here animates a width or a height.
 */
export function NewVideo({
  clip: video,
  place,
  under,
  children,
}: {
  clip: Clip;
  place: Place;
  /** The header's height, which it stays clear of until it's at the top. */
  under: number;
  /** On the video, along its bottom. */
  children?: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const [muted, setMuted] = useState(true);
  const clip = useClip(video, { autoplay: true, loop: true, muted });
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
  const frame = useAnimatedStyle(() => ({
    borderRadius: (r.get() * width) / w.get(),
    transform: [
      { translateX: x.get() - width / 2 },
      { translateY: y.get() - full / 2 },
      { scaleX: w.get() / width },
      { scaleY: h.get() / full },
    ],
  }));
  // Undoes the frame's stretch, so the picture keeps its shape.
  const inside = useAnimatedStyle(() => ({
    transform: [{ scaleY: (w.get() / width) * (full / h.get()) }],
  }));

  return (
    <View className="z-10" style={{ height: box.top + box.height }}>
      <OnVideo>
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', top: 0, left: 0, width, height: full, overflow: 'hidden' },
            frame,
          ]}>
          <Animated.View style={[{ width, height: full }, inside]}>
            {clip.player ? (
              <VideoView
                // No Live Text button over a paused frame (iOS).
                allowsVideoFrameAnalysis={false}
                player={clip.player}
                style={{ flex: 1 }}
                contentFit="cover"
                nativeControls={false}
              />
            ) : (
              <SampleMedia hue={video.hue} />
            )}
          </Animated.View>
        </Animated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Play your video with sound' : 'Mute your video'}
          onPress={() => {
            haptic('select');
            setMuted(!muted);
          }}
          className="absolute overflow-hidden"
          style={{
            ...{ top: box.top, left: box.left, width: box.width, height: box.height },
            borderRadius: box.radius,
          }}>
          {/* What's on the video comes once the video is there. */}
          <Arrive key={place} after={place === 'asking' ? 0 : GLIDE}>
            {children ? (
              <View pointerEvents="none" className="absolute inset-x-0 bottom-0">
                <LinearGradient
                  colors={[`${scrim}00`, `${scrim}cc`]}
                  style={StyleSheet.absoluteFill}
                />
                {children}
              </View>
            ) : place === 'top' ? (
              <View
                pointerEvents="none"
                className="absolute right-3 bottom-3 h-7.5 w-7.5 items-center justify-center rounded-full bg-scrim/40">
                <Icon icon={muted ? VolumeX : Volume2} size={16} />
              </View>
            ) : null}
          </Arrive>
        </Pressable>
      </OnVideo>
    </View>
  );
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
