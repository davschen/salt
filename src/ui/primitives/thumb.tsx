import { Image } from 'expo-image';

import type { IconSize } from './icon';
import { Placeholder } from './placeholder';

/** What a picture is kept by: its address without the link's token, and after # which moment it is. */
const withoutToken = (poster: string) => poster.replace(/\?[^#]*/, '');

/**
 * A recipe's still: the poster frame from its video, fading in over the placeholder, which stays
 * when there's none. Fills its parent (give the parent a size and `overflow-hidden`). Cached on
 * disk, so it shows at once next time.
 */
export function Thumb({
  poster,
  cacheKey,
  keep = true,
  iconSize,
  instant = false,
  onShown,
}: {
  poster?: string;
  /** What tells this still from others at the same address (stills of one video by time). */
  cacheKey?: string;
  /** On the phone, to show at once next time. Not for pictures that only live while you edit. */
  keep?: boolean;
  /** The placeholder's. */
  iconSize?: IconSize;
  /** It takes over from the same still somewhere else: no fade. */
  instant?: boolean;
  onShown?: () => void;
}) {
  return (
    <>
      <Placeholder iconSize={iconSize} />
      {poster ? (
        <Image
          source={{ uri: poster, cacheKey: cacheKey ?? withoutToken(poster) }}
          style={{ position: 'absolute', inset: 0 }}
          contentFit="cover"
          cachePolicy={keep ? 'disk' : 'memory'}
          transition={instant ? 0 : 150}
          onDisplay={onShown}
          accessible={false}
        />
      ) : null}
    </>
  );
}
