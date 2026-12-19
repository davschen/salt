import { Image } from 'expo-image';

import { SampleMedia } from './sample-media';

/**
 * A recipe's still: the poster frame from its video, or the sample stand-in. Fills its parent
 * (give the parent a size and `overflow-hidden`). Cached on disk, so it shows at once next time.
 */
export function Thumb({ poster, hue }: { poster?: string; hue: number }) {
  if (!poster) return <SampleMedia hue={hue} />;
  return (
    <Image
      source={{ uri: poster, cacheKey: poster.split('?')[0] }}
      style={{ position: 'absolute', inset: 0 }}
      contentFit="cover"
      cachePolicy="disk"
      transition={150}
      accessible={false}
    />
  );
}
