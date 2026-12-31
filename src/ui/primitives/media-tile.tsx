import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { ACCESS_WORD, AccessBadge, type Access } from './access-badge';
import { useTiles } from './grid';
import { OnVideo } from './on-video';
import { Thumb } from './thumb';
import { TileTitle } from './tile-title';

/**
 * Half-width tile for two-column grids (creator pages): a 4:5 picture with its title in it and whether it's Free or Paid.
 * Tiles touch: put them in a `flex-row flex-wrap` View.
 */
export type MediaTileProps = {
  /** Which one it is in the grid. */
  index: number;
  /** The video's poster frame, when it has one. */
  poster?: string;
  /** What the picture is in, instead of a plain box: something that opens out of it, say. */
  frame?: (picture: ReactNode, className: string) => ReactNode;
  title: string;
  /** What the title is in, like `frame`. */
  titleFrame?: (title: ReactNode) => ReactNode;
  access: Access;
  onPress: () => void;
};

export function MediaTile({
  index,
  poster,
  title,
  access,
  onPress,
  frame,
  titleFrame,
}: MediaTileProps) {
  const size = useTiles(2)(index);
  const picture = (
    <>
      <Thumb poster={poster} />
      <TileTitle title={title} frame={titleFrame} />
      <View className="absolute top-2 left-2">
        <AccessBadge access={access} />
      </View>
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${ACCESS_WORD[access]}`}
      onPress={onPress}
      style={size}>
      {/* The title is light: so is what shows under it before the picture comes. */}
      <OnVideo>
        {frame ? (
          frame(picture, 'h-full w-full')
        ) : (
          <View className="h-full w-full overflow-hidden bg-secondary">{picture}</View>
        )}
      </OnVideo>
    </Pressable>
  );
}
