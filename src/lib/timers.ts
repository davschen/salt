import { addDays, dateOf, dayOf, type Chapter } from '@/data';

import {
  updateCook as update,
  timed,
  useCookStore,
  withItem,
  type Cooking,
  type CookTimer,
} from './cooks';
import { heldBy, nthOf, runsOf, timeOf, upper } from './repeats';
import { comesBack, cooks, doingOf, duration, needsOf, repeats } from './timing';

/** Timers of a cook (`Cooking.timers`): starting, changing and reading them. */

const MINUTE = 60_000;
/** How long the alarm rings if nobody answers. */
export const RINGS_FOR = 2 * MINUTE;

/** What's left (ms); 0 or less once it's done. */
export const left = (t: CookTimer, now: number) =>
  // Never more than the whole wait: a screen's clock can be a moment behind when it starts.
  t.paused ?? Math.min(t.total, t.endsAt - now);
export const isDone = (t: CookTimer, now: number) => left(t, now) <= 0;

/** Changes a cook there is; a timer without one has nothing to belong to. */
const updateCook = (recipeId: string, to: (cook: Cooking) => Partial<Cooking>) => {
  const cook = useCookStore.getState().cooks[recipeId];
  if (cook) update(recipeId, cook.serves, to);
};

const change = (recipeId: string, timerId: string, to: (t: CookTimer) => CookTimer) =>
  updateCook(recipeId, (c) => ({ timers: c.timers.map((t) => (t.id === timerId ? to(t) : t)) }));

/** Starts the wait after a step's current repeat, from now: not from when the last one ended. */
export function startTimer(
  recipeId: string,
  { ms, ...of }: Pick<CookTimer, 'step' | 'round' | 'label' | 'notice'> & { ms: number },
) {
  const timer: CookTimer = {
    id: `${of.step}-${of.round}`,
    ...{ ...of, total: ms, endsAt: Date.now() + ms },
  };
  updateCook(recipeId, (c) => ({
    timers: [...c.timers.filter((t) => t.step !== of.step), timer],
    times: timed(c, of.step, of.round, 'worked'),
  }));
}

export const pauseTimer = (recipeId: string, id: string) =>
  change(recipeId, id, (t) => ({ ...t, paused: Math.max(0, t.paused ?? t.endsAt - Date.now()) }));

export const resumeTimer = (recipeId: string, id: string) =>
  change(recipeId, id, ({ paused = 0, ...t }) => ({ ...t, endsAt: Date.now() + paused }));

/** +1 min: on what's left, or from now if it's already done. */
export const addMinute = (recipeId: string, id: string) =>
  change(recipeId, id, (t) => {
    if (t.paused !== undefined) return { ...t, paused: t.paused + MINUTE, total: t.total + MINUTE };
    const now = Date.now();
    return t.endsAt > now
      ? { ...t, endsAt: t.endsAt + MINUTE, total: t.total + MINUTE }
      : { ...t, endsAt: now + MINUTE, total: MINUTE, heard: undefined, seen: undefined };
  });

/** Cook mode has shown you it's done: it doesn't take you there a second time. */
export const seeTimer = (recipeId: string, id: string) =>
  change(recipeId, id, (t) => ({ ...t, seen: true }));

const rings = (t: CookTimer) => !t.heard && isDone(t, Date.now());
/** Tapped after it rang: the alarm and the pulsing stop. */
export const hearTimers = () => {
  // On every touch in cook mode: nothing to save while nothing rings.
  if (!Object.values(useCookStore.getState().cooks).some((c) => c.timers.some(rings))) return;
  useCookStore.setState((s) => ({
    cooks: Object.fromEntries(
      Object.entries(s.cooks).map(([id, c]) => [
        id,
        c.timers.some(rings)
          ? {
              ...c,
              timers: c.timers.map((t) => (isDone(t, Date.now()) ? { ...t, heard: true } : t)),
            }
          : c,
      ]),
    ),
  }));
};

/** One repeat of a step is over (its wait too, or skipped): on to the next, or the step's done. */
export function finishRound(recipeId: string, step: number, of: number) {
  updateCook(recipeId, (c) => {
    const round = Math.min(of, (c.rounds[step] ?? 0) + 1);
    return {
      rounds: { ...c.rounds, [step]: round },
      timers: c.timers.filter((t) => t.step !== step),
      times: timed(c, step, round - 1, 'over'),
      ...(round >= of && { finished: withItem(c.finished, step) }),
    };
  });
}

/** Can this step start: everything it needs is finished. Without timing, that's all before it. */
export const canStart = (chapters: Chapter[], step: number, finished: number[], first: number) =>
  needsOf(chapters, first)[step].every((n) => finished.includes(n));

/**
 * What else can be done while one step waits: unfinished steps that can start and aren't waiting
 * themselves. `first` is the first real step (1 after an intro).
 */
export const meanwhile = (
  chapters: Chapter[],
  cook: Cooking | undefined,
  at: number,
  first: number,
) =>
  chapters
    .map((_, i) => i)
    .filter(
      (i) =>
        i >= first &&
        i !== at &&
        !cook?.finished.includes(i) &&
        !cook?.timers.some((t) => t.step === i) &&
        canStart(chapters, i, cook?.finished ?? [], first),
    );

/**
 * Where Next goes from a finished step: the next one along; in a recipe with timing, the next one
 * that can start, else back to the timer that ends soonest. Null: that was everything.
 */
export function nextStep(
  chapters: Chapter[],
  cook: Cooking | undefined,
  at: number,
  first: number,
): number | null {
  if (!chapters.some((c) => c.timing)) return at + 1 < chapters.length ? at + 1 : null;
  const finished = withItem(cook?.finished ?? [], at);
  const can = meanwhile(chapters, cook && { ...cook, finished }, at, first);
  const waiting = (cook?.timers ?? [])
    .filter((t) => t.step !== at)
    .sort((a, b) => a.endsAt - b.endsAt)[0];
  const rest = chapters.map((_, i) => i).filter((i) => i >= first && !finished.includes(i));
  return can.find((i) => i > at) ?? can[0] ?? waiting?.step ?? rest[0] ?? null;
}

/** "3:45 PM", on the phone's own clock style. */
export const clock = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/**
 * When a wait ends, as short as it's clear (owner, 2026-12-24): "8:15 PM" today, "tomorrow", "Sunday" in the
 * next six days, then "1/3". The timeline has the time that goes with another day.
 */
export function untilWhen(at: number, now: number): string {
  const [day, today] = [dayOf(new Date(at)), dayOf(new Date(now))];
  if (day <= today) return clock(at);
  if (day === addDays(today, 1)) return 'tomorrow';
  const date = dateOf(day);
  return day <= addDays(today, 6)
    ? date.toLocaleDateString('en-US', { weekday: 'long' })
    : `${date.getMonth() + 1}/${date.getDate()}`;
}
/** The same after what happens then: "at 8:15 PM", "tomorrow", "on Sunday", "on 1/3". */
export function nextWhen(at: number, now: number): string {
  const words = untilWhen(at, now);
  if (words === 'tomorrow') return words;
  return `${dayOf(new Date(at)) > dayOf(new Date(now)) ? 'on' : 'at'} ${words}`;
}

/** What a timer shows: "4:10" under an hour; before that when it's over, "3:45 PM", "Tomorrow", "Sunday". */
export function timeLeft(t: CookTimer, now: number): string {
  const ms = left(t, now);
  if (ms >= 60 * MINUTE)
    return t.paused === undefined ? upper(untilWhen(t.endsAt, now)) : duration(ms / 1000);
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * What to do when a timer's done: "Time for the third fold", "Time to shape", or "Done simmering" when it's off
 * the heat or nothing comes after it. With only another wait to come: "Time for step 7". `first` is the first
 * real step.
 */
export function doneLine(
  t: Pick<CookTimer, 'step' | 'round' | 'label'>,
  chapters: Chapter[],
  first: number,
): string {
  const chapter = chapters[t.step];
  const { timing } = chapter;
  const next = timing && heldBy(chapters, first, t);
  const time = next && timeOf(runsOf(chapters, first), next);
  if (time?.n) return `Time for the ${nthOf(time.run, time.n)}`;
  if (timing && t.round + 1 < repeats(timing))
    return comesBack(timing)
      ? `Time for ${timing.verb.toLowerCase()} ${t.round + 2}`
      : `Time for step ${t.step - first + 1}`;
  const does = next && !cooks(chapter) && (time?.run.verb ?? doingOf(chapters[next.step]));
  if (does) return `Time to ${does.toLowerCase()}`;
  // What's done is the simmering, not the sauce (owner, 2026-12-24).
  return timing ? `Done ${ingOf(waitVerb(chapter)).toLowerCase()}` : 'Time’s up';
}

/** What a step's wait is: heat is what it says ("Simmer"), the rest is a rest. */
export const waitVerb = (chapter: Chapter | undefined) =>
  (chapter && cooks(chapter) && chapter.timing?.verb) || 'Rest';

/** "Simmer" to "Simmering", "Bake" to "Baking", "Set" to "Setting"; of more words, the first. */
export function ingOf(verb: string) {
  if (/^sous.?vide$/i.test(verb)) return 'Cooking';
  if (/^air.?fry$/i.test(verb)) return 'Air frying';
  const [first, ...rest] = verb.split(' ');
  const stem = /[^eoy]e$/i.test(first)
    ? first.slice(0, -1)
    : // One short syllable doubles its last letter.
      /^[^aeiou]*[aeiou][^aeiouwxy]$/i.test(first)
      ? first + first.slice(-1)
      : first;
  return [`${stem}ing`, ...rest].join(' ');
}

/** How long ago: "12 sec ago", "3 min ago", "2 h ago". */
export function agoWords(ms: number) {
  const s = Math.max(1, Math.floor(ms / 1000));
  if (s < 60) return `${s} sec ago`;
  return s < 3600 ? `${Math.floor(s / 60)} min ago` : `${Math.floor(s / 3600)} h ago`;
}

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast between two colours, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

export type TimerColors = { rest: string; due: string; done: string; dark: string; light: string };

/**
 * A timer's fill and text: `rest` until its last minute, then gradually `due`, then `done` at
 * zero. The text is whichever of light and dark reads better on that fill.
 */
export function timerColors(ms: number, c: TimerColors): { fill: string; ink: string } {
  let fill = c.rest;
  if (ms <= 0) fill = c.done;
  else if (ms < MINUTE) {
    const [from, to] = [rgb(c.rest), rgb(c.due)];
    const k = 1 - ms / MINUTE;
    fill = `#${from
      .map((v, i) =>
        Math.round(v + (to[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  }
  return { fill, ink: contrast(fill, c.light) >= contrast(fill, c.dark) ? c.light : c.dark };
}
