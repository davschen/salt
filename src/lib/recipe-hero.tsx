import { Volume2, VolumeX } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { haptic, IconButton, Video } from '@/ui';

import { useMuted } from './sound';
import { useClip, type Clip } from './use-clip';

/** The top of a recipe's overview: part of the video on a loop, silent until you tap it. */
export function RecipeHero({
  clip: video,
  until,
  what,
  scroll,
}: {
  clip: Clip;
  /** Loops from the start to here, in seconds. */
  until: number;
  /** What's playing, for screen readers: "the intro". */
  what: string;
  /** Its page's scroll. */
  scroll: SharedValue<number>;
}) {
  const [muted, toggle] = useMuted('browsing');
  const clip = useClip(video, { autoplay: true, range: [0, until || 1], muted });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={muted ? `Play ${what} with sound` : `Mute ${what}`}
      onPress={() => {
        haptic('select');
        toggle();
      }}>
      <View className="aspect-square w-full">
        <Stretchy scroll={scroll}>
          <Video player={clip.player} />
        </Stretchy>
        {/* The whole video is the button: this only shows how it is. */}
        <View pointerEvents="none" aria-hidden className="absolute right-3 bottom-3">
          <IconButton icon={muted ? VolumeX : Volume2} label="Sound" variant="glass" />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * The square at the top of a page. Pulled down, the page moves and this doesn't: it stays at the top and
 * stretches to fill what opens up, as in a new recipe.
 */
export function Stretchy({
  scroll,
  children,
}: {
  scroll: SharedValue<number>;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const style = useAnimatedStyle(() => {
    const pulled = Math.max(0, -scroll.get());
    // It grows from its middle: half of that is up already.
    return { transform: [{ translateY: -pulled / 2 }, { scale: 1 + pulled / width }] };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      className="overflow-hidden bg-secondary">
      {children}
    </Animated.View>
  );
}
