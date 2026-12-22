import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';

import { errorText, logEvent } from '@/data';
import { useCookStore } from '@/lib/cooks';
import { RINGS_FOR } from '@/lib/timers';
import { haptic } from '@/ui';

const SOUND = require('../../../assets/sounds/timer.wav') as number;

/**
 * Rings while any timer is done and nobody has tapped it, for two minutes at most, wherever you
 * are in the app and with the phone on silent. Mounted once, at the root.
 */
export function CookAlarm() {
  const cooks = useCookStore((s) => s.cooks);
  // Moves on when the next timer ends, or the ringing has gone on long enough.
  const [now, setNow] = useState(() => Date.now());
  const waiting = Object.values(cooks)
    .flatMap((c) => c.timers)
    .filter((t) => t.paused === undefined && !t.heard && t.endsAt + RINGS_FOR > now);
  const ringing = waiting.some((t) => t.endsAt <= now);
  const change = Math.min(
    ...waiting.map((t) => (t.endsAt > now ? t.endsAt : t.endsAt + RINGS_FOR)),
  );

  useEffect(() => {
    if (!Number.isFinite(change)) return;
    const id = setTimeout(() => setNow(Date.now()), Math.max(0, change - Date.now()) + 20);
    return () => clearTimeout(id);
  }, [change]);

  useEffect(() => {
    if (!ringing) return;
    let player: AudioPlayer | undefined;
    let live = true;
    haptic('warning');
    void (async () => {
      await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' });
      if (!live) return;
      player = createAudioPlayer(SOUND);
      player.loop = true;
      player.play();
    })().catch((e: unknown) => logEvent('error', 'alarm', errorText(e)));
    return () => {
      live = false;
      player?.pause();
      player?.remove();
    };
  }, [ringing]);
  return null;
}
