import { AppState } from 'react-native';

import { reachable } from './backend';
import { AskFirst, Full, Limited, Refused, Stopped } from './limit';
import { online, useOnline } from './online';

/**
 * What's being sent, and how that's going:
 * `fine`; `slow`: moving, with more than 15 seconds to go; `stalled`: nothing got through for 10 seconds, it's trying again by itself;
 * `stopped`: nothing for 45 seconds, everything is kept, and it goes on by itself when the connection is back, or with Try again;
 * `offline`: the phone says it has no connection; `full`: salt has no room for videos, so trying again won't help.
 */
export type Line = {
  is: 'fine' | 'slow' | 'stalled' | 'stopped' | 'offline' | 'full';
  /** About how many bytes have gone, never going back, of all that's known to go. */
  sent: number;
  total: number;
};
export const FINE: Line = { is: 'fine', sent: 0, total: 0 };

const TICK = 1000;
/** Without a sign of life this long, it asks whether anything gets through at all; and how often. */
const ASK = 4000;
/** Nothing has got through for this long: `stalled`. And for this long: it stops. */
const QUIET = 10_000;
const DEAD = 45_000;
/** Away for this long, the connections from before are given up when it's back: an iPhone may take a minute to try them again. */
const AWAY = 20_000;
/** What can't go in pieces, and was cut off this often: this line won't carry it now. */
const DROPS = 8;
/** Longer between two ticks than this, and the phone had put the app to sleep: that time doesn't count. */
const ASLEEP = 4000;
/** An iPhone says a file's bytes are sent while about this many still wait on the phone. */
const AHEAD = 1_500_000;
/** Bytes a second until an answer has told: a weak phone connection. */
const GUESS = 30_000;
/** However slow, what's on its way gets no longer than this. */
const MOST = 90_000;
/** Slower than this isn't a connection. */
const LEAST = 5000;
/** Slower than this, it's worth sending less. */
const SLOW = 150_000;
/** From here on there's room for the video beside it. */
const FAST = 1_000_000;
/** `slow` begins with this many seconds to go. */
const LONG = 15;
/** Google takes a file in steps of this. */
const STEP = 262_144;

/** One try's own side of it. */
export type Try = {
  /** Which try this is, from 0. */
  n: number;
  /** The connection is slow or drops things: the same in fewer bytes, if that can be. */
  weak: boolean;
  /** It's so slow that less will do. */
  slow: boolean;
  signal: AbortSignal;
  /** So many bytes go now, from here on in the whole. `file`: how far they are can be told (`moved`). */
  part: (size: number, from?: number, file?: boolean) => void;
  /** So many of the part's bytes have left, says the phone. */
  moved: (bytes: number) => void;
  /** Something came back. `took`: how long the server had it, so the rest was the connection's. */
  heard: (took?: number) => void;
};
type Parcel = {
  size: number;
  /** Lowest first, when there's a queue. */
  order?: number;
  /** How long the server may think, on the first try and after. */
  think: [number, number];
  /** How often it may stay without an answer while the connection works. */
  tries?: number;
  signal?: AbortSignal;
};

/** What the last answer said, for what comes right after. */
let known = { speed: 0, at: 0 };
const FRESH = 60_000;

/**
 * Sends things so that a weak connection carries each of them once: two at a time, one when it's weak. A phone doesn't say truthfully
 * what has left it (an iPhone takes a megabyte at once and says it's sent), so only answers count: they tell how fast it is, and with
 * that how long the next one may take. Meanwhile the smallest question there is tells whether anything gets through.
 * Shared by all that goes together, like what the steps are made of.
 */
export function newTrip(show: (line: Line) => void = () => {}) {
  type Box = { size: number; sent: number };
  type Running = {
    stop: (why: Error) => void;
    box: Box;
    n: number;
    think: [number, number];
    began: number;
    /** The last sign of its own. */
    last: number;
    /** The part that's on its way; 0 once it's answered. */
    size: number;
    from: number;
    file: boolean;
    moved: number;
    /** Up to where its speed has been counted, and when that was. */
    counted: { bytes: number; at: number } | null;
  };
  const boxes = new Set<Box>();
  const running = new Set<Running>();
  const queue: { order: number; go: () => void; stop: (why: Error) => void }[] = [];
  /** What the last answers say about the speed. */
  let told: { bytes: number; ms: number }[] = [];
  let answered = 0;
  /** It took longer than that would have: no faster than this, until the next answer. */
  let atMost = Infinity;
  /** Between two tries. */
  let pausing = 0;
  /** Its turn, but not begun. */
  let called = 0;
  /** What's asked for and not there yet. */
  let busy = 0;
  /** When something last got through, and when it last asked. */
  let [proof, asked, ticked] = [0, 0, 0];
  let clock: ReturnType<typeof setInterval> | undefined;
  let [most, sentLast] = [32, 0];
  let is: Line['is'] = 'fine';
  let shown = FINE;
  const notes = { stalls: 0, again: 0, stops: 0, sent: 0 };

  const speed = () => {
    if (told.length) return total(told, 'bytes') / (total(told, 'ms') / 1000);
    return Date.now() - known.at < FRESH ? known.speed : null;
  };
  const tell = (bytes: number, ms: number, beside = false) => {
    atMost = Infinity;
    const last = told.at(-1);
    // Two at once: what both sent, over the time of both.
    if (beside && last)
      told[told.length - 1] = { bytes: last.bytes + bytes, ms: last.ms + Math.max(ms, 50) };
    else told.push({ bytes, ms: Math.max(ms, 50) });
    while (told.length > 1 && total(told.slice(1), 'ms') > 8000) told.shift();
    known = { speed: speed()!, at: Date.now() };
  };
  const slow = () => (speed() ?? Infinity) < SLOW;
  const weak = () => slow() || notes.again > 0;
  /** What of it must have left by now. */
  const left = (r: Running) =>
    r.file ? Math.max(0, r.moved - AHEAD) : ((Date.now() - r.began) / 1000) * (speed() ?? 0);
  const sending = () => [...running].filter((r) => r.size && left(r) < r.size).length;
  /** How long it may stay silent: what's on its way at half the speed, and then the server's time. */
  const limit = (r: Running) => {
    const waiting = r.file ? Math.min(r.size - r.moved + AHEAD, AHEAD * 1.5, r.size) : r.size;
    const onTheWay = (waiting / Math.min(speed() ?? GUESS, atMost)) * 2000;
    return r.think[Math.min(r.n, 1)] + Math.min(onTheWay, MOST);
  };

  const say = (now: Line['is'] = is) => {
    is = now;
    for (const r of running)
      if (r.size)
        r.box.sent = Math.max(
          r.box.sent,
          Math.min(r.from + Math.round(left(r)), r.from + Math.floor(r.size * 0.95)),
        );
    const all = [...boxes];
    const line = { is, sent: total(all, 'sent'), total: total(all, 'size') };
    if (line.is === shown.is && line.sent === shown.sent && line.total === shown.total) return;
    shown = line;
    show(line);
  };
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
  const stopAll = () => {
    const why = new Stopped();
    notes.stops++;
    say('stopped');
    for (const r of [...running]) r.stop(why);
    for (const q of queue.splice(0)) q.stop(why);
    return why;
  };
  /** Does anything get through? */
  const look = async () => {
    asked = Date.now();
    const since = asked;
    const yes = await reachable();
    if (!yes || !busy || proof > since) return;
    const away = Date.now() - proof > AWAY;
    proven();
    if (away) for (const r of [...running]) if (r.began < since) r.stop(new Late());
  };

  const tick = () => {
    const now = Date.now();
    const gap = now - ticked;
    ticked = now;
    const { offline } = useOnline.getState();
    // Not on screen, iOS lets it run now and then, without telling it what has gone.
    const away = AppState.currentState === 'background';
    if (gap > ASLEEP || offline || away) {
      proof += gap;
      for (const r of running) {
        r.last += gap;
        r.began += gap;
        r.counted = null;
      }
    }
    if (offline) {
      say('offline');
      for (const r of [...running]) r.stop(new Error('Offline'));
      return;
    }
    if (is === 'offline') is = 'fine';
    if (away) return;
    if (running.size || pausing) {
      if (now - proof >= DEAD) return void stopAll();
      if (now - Math.max(proof, asked) >= ASK) void look();
      if (now - proof >= QUIET && is !== 'stalled') {
        notes.stalls++;
        say('stalled');
      }
    }
    for (const r of [...running]) {
      if (now - r.last <= limit(r)) continue;
      if (r.size) atMost = Math.max(LEAST, Math.min(atMost, r.size / 2 / ((now - r.began) / 1000)));
      r.stop(new Late());
    }
    if (is !== 'stalled') {
      const toGo = (shown.total - shown.sent) / (speed() ?? Infinity);
      // Once said, it stays as long as it's true: not on and off between one thing and the next.
      const silent = speed() === null && [...running].some((r) => now - r.began > QUIET);
      const long = silent || (sending() && toGo > LONG) || (is === 'slow' && slow());
      say(long ? 'slow' : 'fine');
    }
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

  /** One try. Rejects when it's silent for too long, whatever `work` does. */
  async function once<T>(n: number, box: Box, parcel: Parcel, work: (t: Try) => Promise<T>) {
    const abort = new AbortController();
    let over = false;
    const now = Date.now();
    const mine: Running = {
      ...{ box, n, think: parcel.think, began: now, last: now, stop: () => {} },
      // Until it says otherwise, all of it.
      ...{ size: box.size, from: 0, file: false, moved: 0, counted: null },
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
    const part = (size: number, from = 0, file = false) => {
      if (over) return;
      const at = Date.now();
      Object.assign(mine, { size, from, file, moved: 0, counted: null, began: at, last: at });
      notes.sent += size;
      if (file) sentLast = size;
      else if (size) box.size = size;
    };
    const moved = (bytes: number) => {
      if (over || bytes <= mine.moved) return;
      const at = Date.now();
      mine.moved = bytes;
      mine.last = at;
      // The first of them only went into the phone's own pocket.
      if (bytes < AHEAD) return;
      const { counted } = mine;
      if (counted && at - counted.at < 2000) return;
      if (counted) tell(bytes - counted.bytes, at - counted.at);
      mine.counted = { bytes, at };
    };
    const heard = (took?: number) => {
      if (over) return;
      const at = Date.now();
      if (took !== undefined && mine.size) {
        const { counted } = mine;
        const from = Math.max(counted?.at ?? mine.began, answered);
        const beside = !counted && mine.began < answered;
        tell(mine.size - (counted ? counted.bytes - AHEAD : 0), at - took - from, beside);
        answered = at - took;
      }
      if (mine.file && mine.size) most = Math.min(most + 1, 32);
      box.sent = Math.max(box.sent, mine.from + mine.size);
      mine.size = 0;
      mine.last = at;
      proven();
      next();
    };
    try {
      const t = { n, weak: weak(), slow: slow(), signal: abort.signal, part, moved, heard };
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

  /** Does it, again on a new connection when this one stays silent or drops. Throws `Stopped` once nothing gets through. */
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
          // Things get through, and still no answer: that's the server.
          const works = Date.now() - proof < QUIET;
          if (e instanceof Late && works && ++late >= (parcel.tries ?? 2)) throw e;
          notes.again++;
          if (!(e instanceof Refused)) most = Math.max(1, Math.floor(sentLast / STEP / 2));
          pausing++;
          await new Promise((then) =>
            // Dropped while others get through: at once, before the next drop.
            setTimeout(then, e instanceof Late ? 0 : works ? 500 : Math.min(1 + n, 5) * 1000),
          );
          pausing--;
          const dead = Date.now() - proof >= DEAD || (n + 1 >= DROPS && parcel.tries === undefined);
          if (dead && !useOnline.getState().offline) throw stopAll();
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
        if (is === 'stalled') is = slow() ? 'slow' : 'fine';
      }
      say();
    }
  }

  return {
    go,
    /** There's room for something else beside it. */
    roomy: () => (speed() ?? FAST) >= FAST && !notes.again,
    /** How much to send at a time, so that a cut costs little: about 8 seconds' worth, and half after each cut. */
    piece: () => {
      const pace = speed();
      const steps = pace === null ? 4 : Math.max(1, Math.floor((pace * 8) / STEP));
      return Math.min(steps, most) * STEP;
    },
    /** All there was to send has gone. */
    over: () => say('fine'),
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
const total = <K extends string>(all: Record<K, number>[], what: K) =>
  all.reduce((n, one) => n + one[what], 0);
export type Trip = ReturnType<typeof newTrip>;

class Late extends Error {
  constructor() {
    super('No answer');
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
