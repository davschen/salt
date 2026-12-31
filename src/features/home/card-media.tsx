import { useEventListener } from 'expo';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useEffect, useState, type RefObject } from 'react';

import type { Media } from '@/data';
import { useFreshLinks, useSteadyLink } from '@/lib/fresh-links';
import { useLends } from '@/lib/players';
import { Paywall, Thumb, Video } from '@/ui';

/** A locked recipe: where the free preview ends, who to subscribe to and how. */
type Paid = {
  at: number;
  creator: { name: string; photo?: string };
  price: number;
  onSubscribe: () => void;
  onPage: () => void;
  /** The free trial is over and the card was declined. */
  card?: { busy: boolean; change: () => unknown };
};

/**
 * A card's media: the real video looping (its poster until it draws), or the placeholder.
 * A paid recipe you don't subscribe to plays its preview once, then shows the paywall.
 */
export function CardMedia({
  media,
  playerRef,
  paid,
  active = true,
  silent = true,
  lent = false,
}: {
  media: Media;
  /** On screen: plays. Off screen: waits where it was (it starts over once let go). */
  active?: boolean;
  /** Not heard: the sound is off, or another card is the one you hear. */
  silent?: boolean;
  /** The full player has it for now: it plays and pauses it. */
  lent?: boolean;
  /** Holds the card's player, so opening the recipe can carry on from where it got to. */
  playerRef?: RefObject<VideoPlayer | null>;
  /** Locked: where the free preview ends, the creator's price, and how to subscribe. */
  paid?: Paid;
}) {
  return media.uri ? (
    <Looping
      uri={media.uri}
      poster={media.poster}
      playerRef={playerRef}
      paid={paid}
      active={active}
      silent={silent}
      lent={lent}
    />
  ) : (
    <Thumb poster={media.poster} />
  );
}

function setMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

function Looping({
  uri,
  poster,
  playerRef,
  paid,
  active,
  silent,
  lent,
}: {
  uri: string;
  active: boolean;
  silent: boolean;
  lent: boolean;
  poster?: string;
  playerRef?: RefObject<VideoPlayer | null>;
  paid?: Paid;
}) {
  // Reached the paid mark: stopped, blurred, offering to subscribe.
  const [walled, setWalled] = useState(false);
  const links = useSteadyLink(uri);
  const player = useVideoPlayer(links.link ?? null, (p) => {
    p.muted = true;
    // Paid: no looping past the preview (all that someone not subscribed gets).
    p.loop = !paid;
    if (paid) p.timeUpdateEventInterval = 0.25;
  });
  // Also when it comes back from the full player, which had its own sound.
  useEffect(() => {
    if (!lent) setMuted(player, silent);
  }, [silent, lent, player]);
  // Plays only while on screen (and not stopped at the paid mark).
  useEffect(() => {
    if (lent) return;
    if (active && !walled) player.play();
    else player.pause();
  }, [active, walled, player, lent]);
  useFreshLinks(player, links, active && !walled);
  // The full player may have it.
  useLends(player);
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
      <Video player={player} poster={poster} />
      {paid && walled ? (
        <Paywall
          creator={paid.creator}
          price={paid.price}
          onSubscribe={paid.onSubscribe}
          onPage={paid.onPage}
          card={paid.card}
        />
      ) : null}
    </>
  );
}
