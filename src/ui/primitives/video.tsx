import { VideoView, type VideoPlayer } from 'expo-video';
import { useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { Thumb } from './thumb';

/**
 * A video without controls, filling its parent. Until it draws its first frame its poster covers
 * it, or the placeholder; without a player (sample clips) that's all there is.
 */
export function Video({
  player,
  poster,
  drawn = false,
  onDrawn,
}: {
  player: VideoPlayer | null;
  poster?: string;
  /** The player already has a frame up (one borrowed from another view): nothing in between. */
  drawn?: boolean;
  /** Its first frame is on the screen. */
  onDrawn?: () => void;
}) {
  const [cover] = useState(() => new Animated.Value(1));
  const [covered, setCovered] = useState(!drawn);
  if (!player) return <Thumb poster={poster} instant={Boolean(onDrawn)} onShown={onDrawn} />;
  return (
    <>
      <VideoView
        // No Live Text button over a paused frame (iOS).
        allowsVideoFrameAnalysis={false}
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => {
          onDrawn?.();
          Animated.timing(cover, { toValue: 0, duration: 150, useNativeDriver: true }).start(() =>
            setCovered(false),
          );
        }}
      />
      {covered ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: cover }]}>
          <Thumb poster={poster} />
        </Animated.View>
      ) : null}
    </>
  );
}
