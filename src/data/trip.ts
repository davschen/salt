import { AppState } from 'react-native';

import { reachable } from './backend';
import { AskFirst, Full, Limited, Refused, Stopped } from './limit';
import { online, useOnline } from './online';

/**
 * What's being sent, and how that's going:
 * `fine`; `slow`: moving, with more than 15 seconds to go; `stalled`: nothing moved for 10 seconds, it's trying again by itself;
 * `stopped`: nothing for 45 seconds, everything is kept, and it goes on by itself when the connection is back, or with Try again;
 * `offline`: the phone says it has no connection; `full`: salt has no room for videos, so trying again won't help.
 */
export type Line = {
  is: 'fine' | 'slow' | 'stalled' | 'stopped' | 'offline' | 'full';
  /** Bytes on the way so far, never going back, of all that's known to go. */
  sent: number;
  total: number;
};
export const FINE: Line = { is: 'fine', sent: 0, total: 0 };

const TICK = 1000;
/** Nothing moved for this long: this connection is given up for a new one. That one gets longer: it may just be very slow. */
const QUIET = 10_000;
const LONGER = 5000;
const LONGEST = 20_000;
/** Nothing moved for this long, on however many: it stops. */
const DEAD = 45_000;
/** Longer between two ticks than this, and the phone had put the app to sleep: that time doesn't count. */
const ASLEEP = 4000;
/** What a dead connection still takes, it takes at once. Moving after this long is really moving. */
const REALLY = 1500;
/** Slower than this, in bytes a second, it's worth sending less. */
const SLOW = 150_000;
/** From here on there's room for the video beside it. */
const FAST = 1_000_000;
/** `slow` begins with this many seconds to go, and ends under half of it. */
const LONG = 15;
const STEP = 262_144;
/** Bytes that are "sent" can still be waiting on the phone. */
const WAITING = 256_000;

/** One try's own side of it. */
export type Try = {
  /** Which try this is, from 0. */
  n: number;
  /** The connection is slow or drops things: the same in fewer bytes, if that can be. */
  weak: boolean;
  /** It's so slow that less will do. */
  slow: boolean;
  signal: AbortSignal;
  /** So many bytes have gone by now, of this many if that has changed. */
  moved: (bytes: number, size?: number) => void;
  /** All of it has: now the server thinks. */
  gone: () => void;
  /** Something came back. */
  heard: () => void;
};
type Parcel = {
  size: number;
  /** Lowest first, when there's a queue. */
  order?: number;
  /** How long the server may think, on the first try and the second. */
  think: [number, number];
  signal?: AbortSignal;
};

/**
 * Sends things so that a weak connection carries each of them once: two at a time, one when it's weak, and by the bytes that move
 * rather than the clock. Shared by all that goes together, like what the steps are made of.
 */
export function newTrip(show: (line: Line) => void = () => {}) {
  type Box = { size: number; sent: number };
  type Running = { stop: (why: Error) => void; last: number; limit: number; sending: boolean };
  const boxes = new Set<Box>();
  const running = new Set<Running>();
  const queue: { order: number; go: () => void; stop: (why: Error) => void }[] = [];
  /** The last few seconds of sending. */
  let recent: { ms: number; bytes: number }[] = [];
  let bytes = 0;
  /** Between two tries. */
  let pausing = 0;
  /** Its turn, but not begun. */
  let called = 0;
  /** What's asked for and not there yet. */
  let busy = 0;
  let [proof, ticked] = [0, 0];
  let clock: ReturnType<typeof setInterval> | undefined;
  let quiet = QUIET;
  let is: Line['is'] = 'fine';
  let shown = FINE;
  const notes = { stalls: 0, again: 0, stops: 0, sent: 0 };

  const speed = () => {
    const ms = recent.reduce((n, r) => n + r.ms, 0);
    return ms >= 3000 ? recent.reduce((n, r) => n + r.bytes, 0) / (ms / 1000) : null;
  };
  const slow = () => (speed() ?? Infinity) < SLOW;
  const weak = () => slow() || notes.again > 0;
  const sending = () => [...running].filter((r) => r.sending).length;

  const say = (now: Line['is'] = is) => {
    is = now;
    const all = [...boxes];
    const line = {
      ...{ is, total: all.reduce((n, b) => n + b.size, 0) },
      sent: all.reduce((n, b) => n + Math.min(b.sent, b.size), 0),
    };
    if (line.is === shown.is && line.sent === shown.sent && line.total === shown.total) return;
    shown = line;
    show(line);
  };
  /** It really moves, so whatever was wrong is over. */
  const proven = () => {
    proof = Date.now();
    if (is === 'stalled' || is === 'stopped') say('fine');
  };

  const next = () => {
    while (queue.length && sending() + called < (weak() ? 1 : 2)) {
      called++;
      queue.sort((a, b) => a.order - b.order);
      queue.shift()!.go();
    }
  };
  const stopAll = (why: Error) => {
    notes.stops++;
    say('stopped');
    for (const r of [...running]) r.stop(why);
    for (const q of queue.splice(0)) q.stop(why);
  };

  const tick = () => {
    const now = Date.now();
    const gap = now - ticked;
    ticked = now;
    const { offline } = useOnline.getState();
    if (gap > ASLEEP || offline) {
      proof += gap;
      for (const r of running) r.last += gap;
    } else if (sending()) {
      recent = [...recent, { ms: gap, bytes }].slice(-10);
    }
    bytes = 0;
    if (offline) {
      say('offline');
      for (const r of [...running]) r.stop(new Error('Offline'));
      return;
    }
    if (is === 'offline') is = 'fine';
    if ((sending() || pausing) && now - proof >= DEAD) return stopAll(new Stopped());
    for (const r of [...running]) {
      if (now - r.last < r.limit) continue;
      if (r.sending) {
        notes.stalls++;
        quiet = Math.min(quiet + LONGER, LONGEST);
        say('stalled');
      }
      r.stop(new Late(!r.sending));
    }
    if (is !== 'stalled') {
      const left = [...boxes].reduce((n, b) => n + Math.max(0, b.size - b.sent), 0);
      const pace = speed();
      const toGo = pace === null ? 0 : left / Math.max(pace, 1);
      const long = is === 'slow' ? toGo > LONG / 2 : toGo > LONG;
      say(sending() && long ? 'slow' : 'fine');
    } else say();
    next();
  };

  const turn = (order: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const mine = { order, go: resolve, stop: reject };
      signal?.addEventListener('abort', () => {
        const at = queue.indexOf(mine);
        if (at < 0) return;
        queue.splice(at, 1);
        reject(new Error('Cancelled'));
      });
      queue.push(mine);
      // Not at once: what else is asked for in this breath may come first.
      void Promise.resolve().then(next);
    });

  /** One try. Rejects when it's quiet for too long, whatever `work` does. */
  async function once<T>(n: number, box: Box, parcel: Parcel, work: (t: Try) => Promise<T>) {
    const abort = new AbortController();
    let [had, first, over] = [0, 0, false];
    const mine: Running = {
      ...{ last: Date.now(), limit: quiet, sending: true },
      stop: () => {},
    };
    const stopped = new Promise<never>((_, reject) => {
      mine.stop = (why) => {
        reject(why);
        abort.abort();
      };
    });
    const cancel = () => mine.stop(new Error('Cancelled'));
    parcel.signal?.addEventListener('abort', cancel);
    running.add(mine);
    const heard = () => {
      if (over) return;
      mine.last = Date.now();
      proven();
    };
    const moved = (sent: number, size = box.size) => {
      if (over) return;
      const now = Date.now();
      box.size = size;
      // Where it goes on from isn't sent now.
      if (first && sent > had) {
        bytes += sent - had;
        notes.sent += sent - had;
        if (now - first > REALLY) proven();
      }
      if (sent !== had || !first) mine.last = now;
      first ||= now;
      had = sent;
      box.sent = Math.max(box.sent, sent);
    };
    const gone = () => {
      if (over || !mine.sending) return;
      const waiting = Math.min(box.size, WAITING) / Math.max(speed() ?? WAITING, 1);
      mine.sending = false;
      mine.last = Date.now();
      mine.limit = parcel.think[Math.min(n, 1)] + Math.min(waiting * 1000, LONGEST);
      box.sent = box.size;
      next();
    };
    try {
      const t = { n, weak: weak(), slow: slow(), signal: abort.signal, moved, gone, heard };
      const answer = await Promise.race([work(t), stopped]);
      heard();
      box.sent = box.size;
      return answer;
    } finally {
      over = true;
      running.delete(mine);
      parcel.signal?.removeEventListener('abort', cancel);
      next();
    }
  }

  /** Does it, again on a new connection when this one goes quiet or drops. Throws `Stopped` once nothing works. */
  async function go<T>(parcel: Parcel, work: (t: Try) => Promise<T>): Promise<T> {
    const box: Box = { size: parcel.size, sent: 0 };
    boxes.add(box);
    if (is === 'stopped') is = 'fine';
    if (!busy++) {
      proof = ticked = Date.now();
      clock = setInterval(tick, TICK);
    }
    let [late, refused] = [0, 0];
    try {
      for (let n = 0; ; n++) {
        if (useOnline.getState().offline) {
          say('offline');
          await online();
          proof = Date.now();
        }
        await here();
        await turn(parcel.order ?? 0, parcel.signal);
        called--;
        if (parcel.signal?.aborted) throw new Error('Cancelled');
        try {
          return await once(n, box, parcel, work);
        } catch (e) {
          if (parcel.signal?.aborted || final(e)) throw e;
          if (e instanceof Refused && ++refused > 1) throw e;
          if (e instanceof Late && e.thinking && ++late > 1) {
            // The server, or the connection?
            if (await reachable()) throw new Error('No answer');
            stopAll(new Stopped());
            throw new Stopped();
          }
          notes.again++;
          if (e instanceof Late) continue;
          pausing++;
          await new Promise((then) => setTimeout(then, Math.min(1 + n, 5) * 1000));
          pausing--;
          if (Date.now() - proof >= DEAD && !useOnline.getState().offline) {
            stopAll(new Stopped());
            throw new Stopped();
          }
        }
      }
    } catch (e) {
      if (e instanceof Full) say('full');
      // What stopped is still to come; anything else isn't.
      if (!(e instanceof Stopped)) boxes.delete(box);
      throw e;
    } finally {
      if (!--busy) {
        clearInterval(clock);
        if (is === 'slow' || is === 'stalled') is = 'fine';
      }
      say();
    }
  }

  return {
    go,
    /** There's room for something else beside it. */
    roomy: () => (speed() ?? FAST) >= FAST && !notes.again,
    /** How much to send at a time, so that a cut costs little: about 8 seconds' worth, in the steps Google takes. */
    piece: () => {
      const steps = Math.floor(((speed() ?? 0) * 8) / STEP) || (speed() === null ? 4 : 1);
      return Math.min(steps, 32) * STEP;
    },
    /** Forgets what had stopped, before it's asked for again. */
    again: () => boxes.forEach((b) => b.sent < b.size && boxes.delete(b)),
    /** For the log. */
    notes: () => ({
      ...{ stalls: notes.stalls, again: notes.again, stops: notes.stops },
      sentKilobytes: Math.round(notes.sent / 1000),
      pace: Math.round((speed() ?? 0) / 1000) || undefined,
    }),
  };
}
export type Trip = ReturnType<typeof newTrip>;

class Late extends Error {
  constructor(readonly thinking: boolean) {
    super(thinking ? 'No answer' : 'Nothing moved');
  }
}
/** Asking again gives the same. */
const final = (e: unknown) =>
  [Stopped, Full, Limited, AskFirst].some((kind) => e instanceof kind) ||
  (e instanceof Refused && e.status < 500 && ![408, 425].includes(e.status));

/** Once the app is on screen. */
export const here = () =>
  new Promise<void>((resolve) => {
    if (AppState.currentState !== 'background') return resolve();
    const back = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      back.remove();
      resolve();
    });
  });
