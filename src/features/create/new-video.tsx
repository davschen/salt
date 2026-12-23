import { LinearGradient } from 'expo-linear-gradient';
import { VideoView } from 'expo-video';
import { Volume2, VolumeX } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { useClip, type Clip } from '@/lib/use-clip';
import { haptic, Icon, OnVideo, SampleMedia } from '@/ui';

/** Where the video is: in the middle while you're asked for the recipe, a thumbnail beside the
 * keyboard, or across the top. */
export type Place = 'asking' | 'typing' | 'top';

/**
 * The video of a new recipe. It's there the whole way through: only its size changes. Silent until
 * tapped.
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
  const box = {
    asking: { width: Math.min(width * 0.66, 300), height: height * 0.4, top: under, radius: 20 },
    typing: { width: 64, height: 80, top: under, radius: 8 },
    top: { width, height: height * 0.36, top: 0, radius: 0 },
  }[place];
  const left = place === 'typing' ? 20 : (width - box.width) / 2;
  const style = useAnimatedStyle(() => {
    const to = (value: number) =>
      withTiming(value, { duration: 450, reduceMotion: ReduceMotion.System });
    return {
      width: to(box.width),
      height: to(box.height),
      marginTop: to(box.top),
      marginLeft: to(left),
      borderRadius: to(box.radius),
    };
  });
  return (
    <Animated.View style={[{ overflow: 'hidden' }, style]}>
      <OnVideo>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Play your video with sound' : 'Mute your video'}
          onPress={() => {
            haptic('select');
            setMuted(!muted);
          }}
          className="flex-1 bg-background">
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
        </Pressable>
      </OnVideo>
    </Animated.View>
  );
}
