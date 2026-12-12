import { useVideoPlayer, VideoView } from 'expo-video';

import type { Media } from '@/data';
import { SampleMedia } from '@/ui';

/** A card's media: the real video looping muted, or the sample stand-in. */
export function CardMedia({ media }: { media: Media }) {
  return media.uri ? <Looping uri={media.uri} /> : <SampleMedia hue={media.hue} />;
}

function Looping({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={{ position: 'absolute', inset: 0 }}
      contentFit="cover"
      nativeControls={false}
    />
  );
}
