import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useState, type RefObject } from 'react';
import { View } from 'react-native';

import type { Media } from '@/data';
import { SampleMedia, Thumb } from '@/ui';

/** A card's media: the real video looping muted (its poster until it draws), or the stand-in. */
export function CardMedia({
  media,
  playerRef,
  playing = true,
}: {
  media: Media;
  /** Holds the card's player, so opening the recipe can carry on from where it got to. */
  playerRef?: RefObject<VideoPlayer | null>;
  /** Off screen: paused where it got to (the player stays loaded, so it never restarts). */
  playing?: boolean;
}) {
  return media.uri ? (
    <Looping
      uri={media.uri}
      poster={media.poster}
      hue={media.hue}
      playerRef={playerRef}
      playing={playing}
    />
  ) : (
    <SampleMedia hue={media.hue} />
  );
}

function Looping({
  uri,
  poster,
  hue,
  playerRef,
  playing,
}: {
  uri: string;
  playing: boolean;
  poster?: string;
  hue: number;
  playerRef?: RefObject<VideoPlayer | null>;
}) {
  const [showing, setShowing] = useState(false);
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
  });
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);
  useEffect(() => {
    if (!playerRef) return;
    playerRef.current = player;
    return () => {
      playerRef.current = null;
    };
  }, [player, playerRef]);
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
