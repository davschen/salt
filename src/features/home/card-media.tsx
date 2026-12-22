import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useState, type RefObject } from 'react';
import { View } from 'react-native';

import type { Media } from '@/data';
import { Paywall, SampleMedia, Thumb } from '@/ui';

/** A locked recipe: where the free intro ends, who to subscribe to and how. */
type Paid = {
  at: number;
  creator: { name: string; photo?: string };
  price: number;
  onSubscribe: () => void;
  onPage: () => void;
};

/**
 * A card's media: the real video looping muted (its poster until it draws), or the stand-in.
 * A paid recipe you don't subscribe to plays its intro once, then shows the paywall.
 */
export function CardMedia({
  media,
  playerRef,
  paid,
  active = true,
}: {
  media: Media;
  /** On screen: plays. Off screen: waits where it was (it starts over once let go). */
  active?: boolean;
  /** Holds the card's player, so opening the recipe can carry on from where it got to. */
  playerRef?: RefObject<VideoPlayer | null>;
  /** Locked: where the free intro ends, the creator's price, and how to subscribe. */
  paid?: Paid;
}) {
  return media.uri ? (
    <Looping
      uri={media.uri}
      poster={media.poster}
      hue={media.hue}
      playerRef={playerRef}
      paid={paid}
      active={active}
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
  paid,
  active,
}: {
  uri: string;
  active: boolean;
  poster?: string;
  hue: number;
  playerRef?: RefObject<VideoPlayer | null>;
  paid?: Paid;
}) {
  const [showing, setShowing] = useState(false);
  // Reached the paid mark: stopped, blurred, offering to subscribe.
  const [walled, setWalled] = useState(false);
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    // Paid: no looping past the intro (the video someone not subscribed gets is the intro only).
    p.loop = !paid;
    if (paid) p.timeUpdateEventInterval = 0.25;
  });
  // Plays only while on screen (and not stopped at the paid mark).
  useEffect(() => {
    if (active && !walled) player.play();
    else player.pause();
  }, [active, walled, player]);
  useEventListener(player, 'timeUpdate', (e) => {
    if (paid && !walled && e.currentTime >= paid.at - 0.3) {
      player.pause();
      setWalled(true);
    }
  });
  useEventListener(player, 'playToEnd', () => {
    if (paid) setWalled(true);
  });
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
        // No Live Text button over a paused frame (iOS).
        allowsVideoFrameAnalysis={false}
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
      {paid && walled ? (
        <Paywall
          creator={paid.creator}
          price={paid.price}
          onSubscribe={paid.onSubscribe}
          onPage={paid.onPage}
        />
      ) : null}
    </>
  );
}
