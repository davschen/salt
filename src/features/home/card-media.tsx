import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { View } from 'react-native';

import type { Media } from '@/data';
import { SampleMedia, Thumb } from '@/ui';

/** A card's media: the real video looping muted (its poster until it draws), or the stand-in. */
export function CardMedia({ media }: { media: Media }) {
  return media.uri ? (
    <Looping uri={media.uri} poster={media.poster} hue={media.hue} />
  ) : (
    <SampleMedia hue={media.hue} />
  );
}

function Looping({ uri, poster, hue }: { uri: string; poster?: string; hue: number }) {
  const [showing, setShowing] = useState(false);
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  return (
    <>
      <VideoView
        player={player}
        style={{ position: 'absolute', inset: 0 }}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => setShowing(true)}
      />
      {showing ? null : (
        <View pointerEvents="none" className="absolute inset-0">
          <Thumb poster={poster} hue={hue} />
        </View>
      )}
    </>
  );
}
