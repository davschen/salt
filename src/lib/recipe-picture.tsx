import type { VideoPlayer } from 'expo-video';
import type { ReactNode, RefObject } from 'react';
import { View, type ViewStyle } from 'react-native';

import { OnVideo } from '@/ui';

import { useLayers, usePicture, useTitle } from './recipe-layer';

/**
 * A recipe's picture on a page, which grows into the player and which it flies back into
 * (`openRecipe`, with the same page and id). While it's away it leaves a dark square.
 */
export function RecipePicture({
  page,
  id,
  radius = 0,
  player,
  className,
  style,
  children,
}: {
  page: string;
  /** The recipe's, unless it can be on the page more than once. */
  id: string;
  /** Its corners, in points: the same as its class says, or the upper and lower ones. */
  radius?: number | [number, number];
  /** The one playing in it, if there is one. */
  player?: RefObject<VideoPlayer | null>;
  className: string;
  style?: ViewStyle;
  children: ReactNode;
}) {
  const [r, low] = Array.isArray(radius) ? radius : [radius, radius];
  const view = usePicture(page, id, r, low, player);
  const lifted = useLayers((s) =>
    s.layers.some(
      (l) => l.page === page && l.picture === id && (l.state === 'open' || l.state === 'leaving'),
    ),
  );
  return (
    <View
      ref={view}
      collapsable={false}
      className={`overflow-hidden bg-secondary ${className}`}
      style={style}>
      {children}
      {lifted ? (
        // Dark in light mode too, as behind the preview's video.
        <OnVideo>
          <View testID="left-behind" className="absolute inset-0 bg-background" />
        </OnVideo>
      ) : null}
    </View>
  );
}

/**
 * A recipe's title by its picture (the same page and id): it flies into the player with the video, and
 * back. Its place stays empty meanwhile.
 */
export function RecipeTitle({
  page,
  id,
  size,
  onVideo = false,
  className,
  children,
}: {
  page: string;
  id: string;
  /** Its font size, in points. */
  size: number;
  /** It's on the picture, in the always-dark colours. */
  onVideo?: boolean;
  className?: string;
  /** The words, in their type and colour. */
  children: ReactNode;
}) {
  const view = useTitle(page, id, { size, onVideo, words: children });
  const away = useLayers((s) =>
    s.layers.some((l) => l.page === page && l.picture === id && l.titled && l.state !== 'landed'),
  );
  return (
    <View ref={view} collapsable={false} className={className} style={{ opacity: away ? 0 : 1 }}>
      {children}
    </View>
  );
}
