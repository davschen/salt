import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './text';
import { useTileWidth } from './grid';
import { Thumb } from './thumb';

/**
 * Half-width tile for two-column grids (creator pages, Profile): 4:5 media with an optional badge,
 * then the title and an optional caption. Put tiles in a `flex-row flex-wrap gap-0.5` View.
 */
export type MediaTileProps = {
  /** The video's poster frame, when it has one. */
  poster?: string;
  /** What the media is in, instead of a plain box: something that opens out of it, say. */
  frame?: (media: ReactNode, className: string) => ReactNode;
  title: string;
  /** What the title is in, like `frame`. */
  titleFrame?: (title: ReactNode) => ReactNode;
  caption?: string;
  /** Pinned bottom-left over the media, e.g. a Paid or Free Badge. */
  badge?: ReactNode;
  onPress: () => void;
};

export function MediaTile({
  poster,
  title,
  caption,
  badge,
  onPress,
  frame,
  titleFrame,
}: MediaTileProps) {
  const width = useTileWidth(2);
  const name = (
    <Text variant="label" numberOfLines={2}>
      {title}
    </Text>
  );
  const media = (
    <>
      <Thumb poster={poster} />
      {badge ? <View className="absolute bottom-2 left-2">{badge}</View> : null}
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{ width }}>
      {frame ? (
        frame(media, 'aspect-[4/5] w-full')
      ) : (
        <View className="aspect-[4/5] w-full overflow-hidden bg-secondary">{media}</View>
      )}
      <View className="gap-0.5 px-5 pt-2 pb-4">
        {titleFrame ? titleFrame(name) : name}
        {caption ? (
          <Text variant="caption" tone="subtle" numberOfLines={1}>
            {caption}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
