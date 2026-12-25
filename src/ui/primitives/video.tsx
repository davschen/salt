import { VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { Thumb } from './thumb';

/**
 * A video without controls, filling its parent. Until it draws its first frame its poster covers
 * it, or the placeholder; without a player (sample clips) that's all there is.
 */
export function Video({
  player,
  poster,
  posterKey,
  drawn = false,
  wait = false,
  onDrawn,
}: {
  player: VideoPlayer | null;
  poster?: string;
  /** What the poster is kept by on the phone, when its address changes. */
  posterKey?: string;
  /** The player already has a frame up (one borrowed from another view): nothing in between. */
  drawn?: boolean;
  /** Its first frame isn't the one to see yet: the poster stays. */
  wait?: boolean;
  /** Its first frame is on the screen. */
  onDrawn?: () => void;
}) {
  const [cover] = useState(() => new Animated.Value(1));
  const [covered, setCovered] = useState(!drawn);
  const [up, setUp] = useState(drawn);
  const clear = up && covered && !wait;
  useEffect(() => {
    if (!clear) return;
    Animated.timing(cover, { toValue: 0, duration: 150, useNativeDriver: true }).start(() =>
      setCovered(false),
    );
  }, [clear, cover]);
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
          setUp(true);
        }}
      />
      {covered ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: cover }]}>
          <Thumb poster={poster} cacheKey={posterKey} />
        </Animated.View>
      ) : null}
    </>
  );
}
