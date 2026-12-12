import { useEventListener } from 'expo';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';

/** A video to play: a real file or URL, or (no uri) a sample stand-in on a simulated clock. */
export type Clip = { uri?: string; duration: number; hue: number };

export type ClipPlayback = {
  /** The real player when the clip is a picked video; null for a sample clip. */
  player: VideoPlayer | null;
  time: number;
  duration: number;
  playing: boolean;
  toggle: () => void;
  pause: () => void;
  seek: (t: number) => void;
  /** Move the playhead by a number of seconds (scrubbing). */
  seekBy: (delta: number) => void;
};

/**
 * Plays a clip: a picked video through expo-video, or a sample clip on a simulated clock, behind
 * one interface so the chapter screen doesn't care which.
 */
export function useClip(
  clip: Clip | null,
  { loop = false, autoplayMuted = false } = {},
): ClipPlayback {
  const player = useVideoPlayer(clip?.uri ?? null, (p) => {
    p.loop = loop;
    p.muted = autoplayMuted;
    p.timeUpdateEventInterval = 0.1;
    if (autoplayMuted) p.play();
  });
  const real = Boolean(clip?.uri);
  const duration = clip?.duration ?? 0;
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(!real && autoplayMuted);

  useEventListener(player, 'timeUpdate', (e) => {
    if (real) setTime(e.currentTime);
  });
  useEventListener(player, 'playingChange', (e) => {
    if (real) setPlaying(e.isPlaying);
  });

  // Sample clips: advance a clock while "playing"; stop (or loop) at the end.
  useEffect(() => {
    if (real || !playing) return;
    const id = setInterval(() => {
      setTime((t) => {
        const next = t + 0.1;
        if (next < duration) return next;
        if (loop) return 0;
        setPlaying(false);
        return duration;
      });
    }, 100);
    return () => clearInterval(id);
  }, [real, playing, duration, loop]);

  const clamp = (t: number) => Math.max(0, Math.min(t, duration));
  const seek = (t: number) => {
    const target = clamp(t);
    if (real) player.seekBy(target - player.currentTime);
    setTime(target);
  };
  const seekBy = (delta: number) => {
    if (real) player.seekBy(delta);
    setTime((t) => clamp(t + delta));
  };
  const pause = () => {
    if (real) player.pause();
    else setPlaying(false);
  };
  const toggle = () => {
    if (real) {
      if (player.playing) player.pause();
      else {
        if (time >= duration - 0.05) player.replay();
        else player.play();
      }
    } else {
      if (!playing && time >= duration - 0.05) setTime(0);
      setPlaying((p) => !p);
    }
  };

  return { player: real ? player : null, time, duration, playing, toggle, pause, seek, seekBy };
}
