import { useEventListener } from 'expo';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { use, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import { logEvent } from '@/data';

import { useFreshLinks, useSteadyLink } from './fresh-links';
import { PlayersWait, usePlayerGone, useLends, withPlayer } from './players';

/** A video to play: a real file or URL, or (no uri) a sample stand-in on a simulated clock. */
export type Clip = {
  uri?: string;
  duration: number;
  /** The video's id in the phone's library, when it was picked there. */
  library?: string;
};

export type ClipPlayback = {
  /** The real player when the clip is a picked video; null for a sample clip. */
  player: VideoPlayer | null;
  /** The playhead, in seconds. With `redraw` it's only as fresh as the last change that mattered. */
  time: number;
  /** The playhead as it moves, for what's drawn from it without redrawing the screen. */
  clock: SharedValue<number>;
  duration: number;
  playing: boolean;
  /** Someone paused it. `playing` also goes false for a moment on every jump. */
  paused: boolean;
  toggle: () => void;
  play: () => void;
  pause: () => void;
  /** Stands still for as long as it's held, then goes on as it was. Not a pause. */
  freeze: (on: boolean) => void;
  seek: (t: number) => void;
  /** On its way to another place in the video, and whether that part still has to load. */
  coming: { to: number; waits: boolean } | null;
  /**
   * Following a finger: paused meanwhile, roughly at first and exactly at the end, where it plays
   * on if it was playing. In a clip with a range it stays inside.
   */
  scrub: { start: () => void; to: (t: number) => void; end: (t: number) => void };
  /** A finger is moving it. */
  scrubbing: boolean;
  /** Twice as fast, at the same pitch, or as it was. */
  hurry: (on: boolean) => void;
  /** Move the playhead by a number of seconds. */
  seekBy: (delta: number) => void;
  /** The player has got to where it begins (`range`, `start`). Before that it shows the start of the video. */
  there: boolean;
  /** Played to the end of the video and stopped (until it plays again). A paid recipe's video
   * for someone not subscribed is a preview only, so this is also how its paid mark shows. */
  ended: boolean;
};

export type ClipOptions = {
  loop?: boolean;
  autoplay?: boolean;
  /** Follows changes, not just the first value. */
  muted?: boolean;
  /** Loop only this part, [start, end] in seconds (cook mode's current step). Jumps to start when it changes. */
  range?: [number, number];
  /** With a range: pauses at its first frame after this many plays; playing it again gives as many more. */
  plays?: number;
  /**
   * What the screen shows that depends on the time (which chapter, say): it's redrawn only when this
   * changes, not ten times a second. Drawing that often makes every animation on it stutter.
   */
  redraw?: (time: number) => unknown;
  /** Begin here (seconds) instead of at 0: carrying on from where a feed card had got to. */
  start?: number;
  /**
   * Play through this player instead of loading the clip again: a feed card's, already loaded
   * and playing, so opening the recipe doesn't wait for the video. Given back as it was found
   * (muted, looping) when this unmounts.
   */
  borrow?: VideoPlayer;
};

type PlayerSettings = Pick<VideoPlayer, 'muted' | 'loop' | 'timeUpdateEventInterval'>;

/**
 * Moves the playhead to an exact time. Absolute, not relative: a relative jump is worked out
 * from a time read a moment earlier, and the video plays on meanwhile, so it lands early.
 */
function seekTo(player: VideoPlayer, t: number) {
  withPlayer(player, (p) => {
    p.currentTime = t;
  });
}
const change = (player: VideoPlayer, next: object) =>
  void withPlayer(player, (p) => Object.assign(p, next));

/** While a finger moves it: near enough, soon. */
const ROUGH = { toleranceBefore: 0.2, toleranceAfter: 0.2 };
const EXACT = { toleranceBefore: 0, toleranceAfter: 0 };
const FOLLOWING = { scrubbingModeEnabled: true };

/** As good as at the start of its range (seconds). */
const NEAR = 0.1;
/** A little short of the end of what's loaded, which may not play yet. */
const EDGE = 0.3;
/** Whether the player has this moment already: a file on the phone always does. */
const hasAlready = (player: VideoPlayer, uri: string | undefined, t: number) =>
  !uri?.startsWith('http') || t <= (withPlayer(player, (p) => p.bufferedPosition) ?? 0) - EDGE;

/**
 * Loads the whole video, for someone who has stayed on it: jumping inside what's loaded is instant.
 * `on` false goes back to only what plays next.
 */
export const loadWhole = (player: VideoPlayer, seconds: number, on: boolean) =>
  change(player, { bufferOptions: { preferredForwardBufferDuration: on ? seconds : 0 } });

/** Loads only the first seconds of a video that waits its turn. `on` false goes back to what the phone finds enough. */
export const loadStart = (player: VideoPlayer, on: boolean) =>
  change(player, { bufferOptions: { preferredForwardBufferDuration: on ? 4 : 0 } });

/** Applies settings to a player and returns the ones it had. */
function settings(player: VideoPlayer, next: Partial<PlayerSettings>): PlayerSettings {
  const was = {
    muted: player.muted,
    loop: player.loop,
    timeUpdateEventInterval: player.timeUpdateEventInterval,
  };
  Object.assign(player, next);
  return was;
}

/**
 * Plays a clip: a picked video through expo-video, or a sample clip on a simulated clock, behind
 * one interface so screens don't care which.
 */
export function useClip(
  clip: Clip | null,
  {
    loop = false,
    autoplay = false,
    muted = false,
    range,
    plays = Infinity,
    redraw,
    start = 0,
    borrow,
  }: ClipOptions = {},
): ClipPlayback {
  // Read once: a player borrowed at open stays borrowed for this screen's life, or as long as its card is there.
  const [borrowed, setBorrowed] = useState(borrow);
  const links = useSteadyLink(clip?.uri);
  const { link } = links;
  const waits = use(PlayersWait);
  const own = useVideoPlayer(borrowed || waits ? null : (link ?? null), (p) => {
    p.loop = loop;
    p.muted = muted;
    // Often enough to catch a looping step's end before the next step's first frame shows.
    p.timeUpdateEventInterval = range ? 0.05 : 0.1;
    if (start > 0) p.currentTime = start;
    if (autoplay) p.play();
  });
  const player = borrowed ?? own;
  const freed = useRef(false);
  useEffect(() => {
    if (!borrowed) return;
    const was = settings(borrowed, { muted, loop, timeUpdateEventInterval: 0.1 });
    return () => {
      if (freed.current) return;
      withPlayer(borrowed, (p) => {
        settings(p, was);
        // Watched to its end, where play alone does nothing.
        if (p.duration > 0 && p.currentTime >= p.duration - 0.1) p.currentTime = 0;
        p.play();
      });
    };
    // Settings are applied once, when the player is borrowed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [borrowed]);
  // What flies home, and its copy, show this one.
  useLends(borrowed ? null : own);
  const real = Boolean(clip?.uri);
  const duration = clip?.duration ?? 0;
  const [time, drawTime] = useState(range ? range[0] : borrowed ? borrowed.currentTime : start);
  const clock = useSharedValue(time);
  /** The playhead for our own sums: `time` may lag, and asking `clock` waits for the UI thread. */
  const at = useRef(time);
  const setTime = (t: number) => {
    at.current = t;
    clock.set(t);
    drawTime((drawn) => (redraw && redraw(drawn) === redraw(t) ? drawn : t));
  };
  const [playing, setPlaying] = useState(borrowed ? borrowed.playing : !real && autoplay);
  const [paused, setPaused] = useState(
    borrowed ? !borrowed.playing && borrowed.status !== 'loading' : !autoplay,
  );
  const [from, to] = range ?? [0, duration];
  const ranged = Boolean(range);
  // It goes back to its place, and on, below.
  useFreshLinks(player, links, false, false);

  // A new range starts at its beginning (state adjusted during render; the real player seeks below).
  const [rangeFrom, setRangeFrom] = useState(from);
  if (ranged && from !== rangeFrom) {
    setRangeFrom(from);
    drawTime(from);
  }
  const [coming, setComing] = useState<ClipPlayback['coming']>(null);
  /** The jump under way: where, since when, and whether that part was loaded. */
  const jump = useRef<{ to: number; since: number; loaded: boolean } | null>(null);
  const arrived = () => {
    if (!jump.current) return;
    const { since, loaded } = jump.current;
    jump.current = null;
    setComing(null);
    const ms = Date.now() - since;
    // Only the slow ones: a few hundred every day are fine.
    if (ms > 700) logEvent('info', 'video', 'jumped', { ms, loaded });
  };
  /** A sample clip at twice the speed. */
  const [fast, setFast] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const wasPlaying = useRef(false);
  /** Where the player has to get to first: it begins at 0, also when its link is replaced. */
  const goal = useRef(from);
  const frozen = useRef(false);
  /** Plays of the range since it last began to play. */
  const played = useRef(0);
  const stop = () => {
    if (real) withPlayer(player, (p) => p.pause());
    else setPlaying(false);
  };
  const pause = () => {
    setPaused(true);
    stop();
  };
  /** Back to the start of the range. A late tick from before the jump isn't another play. */
  const startOver = () => {
    if (at.current >= to - 0.5) played.current += 1;
    setTime(from);
    if (played.current >= plays) pause();
  };
  useEffect(() => {
    if (real) change(player, { muted });
  }, [real, player, muted]);
  useEffect(() => {
    if (!ranged) return;
    at.current = from;
    goal.current = from;
    clock.set(from);
    if (real) seekTo(player, from);
  }, [from, real, ranged, player, clock]);

  const [there, setThere] = useState(!real || (ranged ? from : borrowed ? 0 : start) < NEAR);
  // Another link starts over: back to where it was. Another video picked in its place starts at its beginning.
  const [playedLink, setPlayedLink] = useState(link);
  if (link !== playedLink) {
    setPlayedLink(link);
    if (real && !borrowed && (ranged || link?.split('?')[0] === playedLink?.split('?')[0]))
      setThere(false);
  }
  // Its card is going, and the player with it: from here on it's our own, at the same place.
  usePlayerGone((gone) => {
    if (gone !== borrowed) return;
    freed.current = true;
    setBorrowed(undefined);
    setThere(false);
  });
  useEffect(() => {
    goal.current = at.current;
  }, [link, borrowed]);
  const isNear = (t: number) => t >= goal.current - NEAR && t < goal.current + 3;
  /** Ready to play: is it where it should be? If not, it's sent there (again). */
  const arrive = () => {
    if (!isNear(withPlayer(player, (p) => p.currentTime) ?? 0)) seekTo(player, goal.current);
    else setThere(true);
    if (!paused && !frozen.current) withPlayer(player, (p) => p.play());
  };
  const check = useEffectEvent(arrive);
  // Standing still it may never say so.
  useEffect(() => {
    if (there) return;
    const id = setInterval(() => {
      if (withPlayer(player, (p) => p.status) === 'readyToPlay') check();
    }, 1000);
    return () => clearInterval(id);
  }, [there, player]);

  useEventListener(player, 'timeUpdate', (e) => {
    // Under a finger the time is the finger's.
    if (!real || scrubbing) return;
    if (!there) {
      if (!isNear(e.currentTime)) return;
      setThere(true);
    }
    // It moves on from there: it's playing.
    const gone = e.currentTime - (jump.current?.to ?? 0);
    if (jump.current && gone > 0.05 && gone < 3) arrived();
    if (ranged && e.currentTime >= to - 0.08) {
      seekTo(player, from);
      startOver();
    } else setTime(e.currentTime);
  });
  // The last step runs to the end of the video, which stops before the check above sees its end:
  // start it over from here too.
  const [ended, setEnded] = useState(false);
  useEventListener(player, 'playToEnd', () => {
    if (!real || !there) return;
    if (!ranged) {
      if (!loop) setEnded(true);
      return;
    }
    seekTo(player, from);
    startOver();
    if (played.current < plays) withPlayer(player, (p) => p.play());
  });
  useEventListener(player, 'playingChange', (e) => {
    if (real) setPlaying(e.isPlaying);
    if (e.isPlaying) setEnded(false);
  });

  useEventListener(player, 'statusChange', ({ status }) => {
    if (!there && status === 'readyToPlay') arrive();
    // Told to play before it had its video.
    else if (status === 'readyToPlay' && real && !paused && !ended && !frozen.current && !scrubbing)
      withPlayer(player, (p) => p.play());
    if (!jump.current) return;
    if (status === 'loading') setComing({ to: jump.current.to, waits: true });
    // Paused, it only has to show the picture.
    else if (status === 'readyToPlay' && paused) arrived();
  });

  // Sample clips: advance a clock while "playing"; stop (or loop) at the end.
  const tick = useEffectEvent(() => {
    const next = at.current + (fast ? 0.2 : 0.1);
    if (next < to) return setTime(next);
    if (loop || ranged) return startOver();
    setPlaying(false);
    setEnded(true);
    setTime(to);
  });
  useEffect(() => {
    if (real || !playing) return;
    const id = setInterval(() => tick(), 100);
    return () => clearInterval(id);
  }, [real, playing]);

  const clamp = (t: number) => Math.max(0, Math.min(t, duration));
  const place = (t: number) => {
    const target = clamp(t);
    goal.current = target;
    if (real) seekTo(player, target);
    setTime(target);
    setEnded(false);
  };
  const seek = (t: number) => {
    if (real) {
      const to = clamp(t);
      const loaded = hasAlready(player, clip?.uri, to);
      jump.current = { to, since: Date.now(), loaded };
      setComing({ to, waits: !loaded });
    }
    place(t);
  };
  const seekBy = (delta: number) => {
    if (real) withPlayer(player, (p) => p.seekBy(delta));
    setTime(clamp(at.current + delta));
  };
  const go = () => {
    if (real) withPlayer(player, (p) => p.play());
    else setPlaying(true);
    setEnded(false);
  };
  const play = () => {
    frozen.current = false;
    setPaused(false);
    played.current = 0;
    go();
  };
  const freeze = (on: boolean) => {
    frozen.current = on;
    if (on) stop();
    else if (!paused && !ended) go();
  };
  const hurry = (on: boolean) => {
    if (real) change(player, { playbackRate: on ? 2 : 1, preservesPitch: true });
    else setFast(on);
  };
  // Never quite the end, where the video stops or its step starts over.
  const inside = (t: number) => Math.max(from, Math.min(t, to - 0.15));
  const scrub = {
    start: () => {
      wasPlaying.current = !paused && !ended;
      setScrubbing(true);
      stop();
      // The player goes to the latest place asked for once it has reached the one before.
      if (real) change(player, { seekTolerance: ROUGH, scrubbingModeOptions: FOLLOWING });
    },
    to: (t: number) => place(inside(t)),
    end: (t: number) => {
      if (real) change(player, { seekTolerance: EXACT, scrubbingModeOptions: {} });
      seek(inside(t));
      setScrubbing(false);
      if (wasPlaying.current) go();
    },
  };
  const toggle = () => {
    // On its way to another place it isn't `playing`, but nobody paused it.
    const now = real ? withPlayer(player, (p) => ({ on: p.playing, status: p.status })) : null;
    const loading = now?.status === 'loading';
    if (real ? now?.on || (loading && !paused) : playing) return pause();
    const over = at.current >= duration - 0.05;
    if (over && real) withPlayer(player, (p) => p.replay());
    else if (over) setTime(0);
    play();
  };

  return {
    player: real ? player : null,
    time,
    clock,
    duration,
    playing,
    paused,
    freeze,
    toggle,
    play,
    pause,
    seek,
    coming,
    seekBy,
    scrub,
    scrubbing,
    hurry,
    there,
    ended,
  };
}
