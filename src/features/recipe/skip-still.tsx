import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { useStoryboard, type Recipe } from '@/data';

/** Comes and goes softly, and isn't there otherwise. */
function Fade({ on, children }: { on: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(on);
  if (on && !mounted) setMounted(true);
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withTiming(on ? 1 : 0, { duration: on ? 150 : 180 }));
    if (on) return;
    const id = setTimeout(() => setMounted(false), 200);
    return () => clearTimeout(id);
  }, [on, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return mounted ? (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {children}
    </Animated.View>
  ) : null;
}

/** Covers at once and leaves softly. Always there, so what's in it is drawn before it's needed. */
function Cover({ on, children }: { on: boolean; children: React.ReactNode }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(on ? 1 : withTiming(0, { duration: 180 }));
  }, [on, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <Animated.View
      testID="skip-still"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}>
      {children}
    </Animated.View>
  );
}

/** Whether something has gone on for this long. */
export function useSince(on: boolean, ms: number) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setLong(true), ms);
    return () => {
      clearTimeout(id);
      setLong(false);
    };
  }, [on, ms]);
  return on && long;
}

/**
 * Over the video after a skip it has to load: a still of the moment it jumps to, from the small
 * pictures of the whole video (its poster until those are here), until the video draws. Until the
 * still itself is drawn the video keeps its last frame: never an empty box. When it all takes a
 * while, the system's spinner, small and faint.
 */
export function SkipStill({
  recipe,
  to,
  pictures,
}: {
  recipe: Recipe;
  /** Where it's going, while it has to load. */
  to: number | null;
  /** Get the small pictures ready: someone is watching. */
  pictures: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const { data: board } = useStoryboard(recipe.id, pictures);
  // It keeps its picture while it fades.
  const [last, setLast] = useState(0);
  if (to !== null && to !== last) setLast(to);
  const slow = useSince(to !== null, 600);
  const color = useCSSVariable('--color-text') as string;

  const tile = board?.tiles.findLast((t) => t.start <= last + 0.3) ?? board?.tiles[0];
  const poster = recipe.media.poster;
  const url = board && tile ? board.url : poster;
  // The address without its signature, which changes while the picture doesn't.
  const picture = url?.replace(/\?[^#]*/, '');
  const [drawn, setDrawn] = useState<string>();
  return (
    <>
      <Cover on={to !== null && Boolean(picture) && drawn === picture}>
        {board && tile ? (
          pictures ? (
            <Tile
              board={board}
              tile={tile}
              width={width}
              height={height}
              onDrawn={() => setDrawn(picture)}
            />
          ) : null
        ) : poster && (to !== null || drawn === picture) ? (
          <Image
            source={{ uri: poster, cacheKey: picture }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={12}
            accessible={false}
            onDisplay={() => setDrawn(picture)}
          />
        ) : null}
      </Cover>
      <Fade on={slow}>
        <View className="flex-1 items-center justify-center opacity-60">
          <ActivityIndicator size="small" color={color} accessibilityLabel="Loading" />
        </View>
      </Fade>
    </>
  );
}

type Board = NonNullable<ReturnType<typeof useStoryboard>['data']>;

/** One of the small pictures, enlarged to cover the screen. */
function Tile({
  board,
  tile,
  width,
  height,
  onDrawn,
}: {
  board: Board;
  tile: Board['tiles'][number];
  width: number;
  height: number;
  onDrawn: () => void;
}) {
  const { tile_width: w, tile_height: h, tiles } = board;
  const scale = Math.max(width / w, height / h);
  const sheet = {
    width: (Math.max(...tiles.map((t) => t.x)) + w) * scale,
    height: (Math.max(...tiles.map((t) => t.y)) + h) * scale,
  };
  return (
    <View
      className="absolute overflow-hidden"
      style={{
        ...{ width: w * scale, height: h * scale },
        ...{ left: (width - w * scale) / 2, top: (height - h * scale) / 2 },
      }}>
      <Image
        source={{ uri: board.url, cacheKey: board.url.split('?')[0] }}
        style={{ position: 'absolute', left: -tile.x * scale, top: -tile.y * scale, ...sheet }}
        contentFit="fill"
        blurRadius={1}
        accessible={false}
        onDisplay={onDrawn}
      />
    </View>
  );
}
