import { errorText, listenTo, logEvent, splitVideo, type Heard } from '@/data';
import { newStep, placed, waiting, type Step, type StepLine } from '@/lib/steps';

import { meant, settle, useDraft, type Clip } from './draft-store';
import { readFrames, type SmallFrame } from './read-frames';
import { readSound } from './read-sound';

/**
 * Salt's first go at a new recipe: places the written steps in the video, or writes them, and
 * suggests ingredients. Then it checks itself against the voiceover once that's written out.
 * Everything here gives way to you: steps you've changed stay, and it all stops at Next.
 */

/** The small frames being read, or read, of the video picked last. */
let small: { uri: string; frames: Promise<SmallFrame[]> } | null = null;

/** Starts early, while you write the recipe, so they're ready when it's time to split. */
export function framesOf(uri: string, duration: number): Promise<SmallFrame[]> {
  if (small?.uri === uri) return small.frames;
  const mine = { uri, frames: readFrames(uri, duration) };
  small = mine;
  void trySound(uri, duration);
  // A failure isn't kept: asked again, it tries again.
  mine.frames.catch(() => {
    if (small === mine) small = null;
  });
  return mine.frames;
}

/**
 * The test before Task 8 of `docs/tasks/split-video.md`: can this phone copy the sound out of its
 * own videos, and how long does it take? Only sizes and times are logged; nothing is sent.
 */
async function trySound(uri: string, duration: number) {
  const began = Date.now();
  try {
    const sound = await readSound(uri);
    logEvent('info', 'sound', sound ? 'copied' : 'none', {
      ms: Date.now() - began,
      duration,
      ...(sound && {
        seconds: Math.round(sound.seconds * 10) / 10,
        shift: Math.round(sound.shift * 100) / 100,
        kilobytes: Math.round(sound.bytes.length / 1000),
      }),
    });
  } catch (e) {
    logEvent('error', 'sound', errorText(e), { ms: Date.now() - began, duration });
  }
}

const plain = ({ qty, unit, name, guess }: StepLine): StepLine => ({
  ...{ qty, unit, name },
  ...(guess && { guess }),
});
const pause = (ms: number) => new Promise((next) => setTimeout(next, ms));
/** Milliseconds between cuts dropping onto the strip. */
const DROP = 130;

/** `still`: the cuts come all at once (reduced motion). Never throws. */
export async function splitForMe(still: boolean) {
  const { clip, auto, steps, leftover, title } = useDraft.getState();
  const written = waiting(steps);
  if (auto !== 'waiting' || !clip) return;
  // A sample clip has no pictures to go by.
  if (!clip.uri && !written.length && !leftover.length) return;
  useDraft.setState({ auto: 'working' });
  const mine = () => {
    const d = useDraft.getState();
    return d.clip === clip && d.auto === 'working';
  };
  try {
    const found = await splitVideo({
      frames: clip.uri ? await framesOf(clip.uri, clip.duration) : [],
      ...{ length: clip.duration, title, leftover: leftover.map(plain) },
      written: written.map(({ text, ingredients }) => ({
        ...{ text, ingredients: ingredients.map(plain) },
      })),
    });
    if (!mine()) return;
    // You've begun splitting it yourself: yours stay.
    if (placed(useDraft.getState().steps).length > 1) return useDraft.setState({ auto: 'done' });

    const made = found.steps.map(({ start, sure, text, ingredients }, i): Step => {
      const own = written[i] ?? newStep(null, { text });
      const check = sure || start === 0 ? undefined : true;
      return { ...own, start, check, ingredients: ingredients.map(meant) };
    });
    const theirs = new Set(written.map((w) => w.id));
    useDraft.setState((d) => {
      const intro = made[0].start !== 0;
      const says = found.description || found.title || d.description || d.title;
      const opening = d.steps
        .filter((s) => !theirs.has(s.id))
        .map((s) => (s.text || s.touched ? s : { ...s, text: says }));
      return {
        intro,
        title: d.title || found.title,
        description: d.description || found.description,
        leftover: found.leftover.map(meant),
        // Without an intro, the first step takes the opening's place.
        steps: intro ? opening : made.slice(0, 1),
        dropping: intro ? made : made.slice(1),
      };
    });
    while (mine() && useDraft.getState().dropping.length) {
      useDraft.setState(({ steps: there, dropping: [next, ...rest] }) =>
        still
          ? { steps: [...there, next, ...rest], dropping: [] }
          : { steps: [...there, next], dropping: rest },
      );
      if (!still) await pause(DROP);
    }
    if (!mine()) return;
    const listed = leftover.length > 0 || written.some((w) => w.ingredients.length > 0);
    useDraft.setState((d) => ({
      ...settle(d),
      auto: 'done',
      made: { steps: !written.length, ingredients: !listed },
    }));
    if (clip.uri) await hear(clip, { written: written.length > 0, listed });
  } catch (e) {
    logEvent('error', 'split', errorText(e));
    if (mine()) useDraft.setState((d) => ({ ...settle(d), auto: 'failed' }));
  }
}

type How = { written: boolean; listed: boolean };
const HEAR_EVERY = 5000;
const HEAR_TRIES = 60;

/** Waits for the upload and its voiceover, then checks the split against it. */
async function hear(clip: Clip, how: How) {
  for (let tries = 0; tries < HEAR_TRIES; tries++) {
    const { upload, steps, intro } = useDraft.getState();
    if (upload?.id) {
      const sent = placed(steps).slice(intro ? 1 : 0);
      const heard = await listenTo({
        ...{ uploadId: upload.id, length: clip.duration, ...how },
        steps: sent.map((s) => ({
          ...{ start: s.start, text: s.text, ingredients: s.ingredients.map(plain) },
        })),
      });
      if (!still(clip) || heard.state === 'silent') return;
      if (heard.state === 'heard') {
        useDraft.setState((d) => afterHearing(d, sent, heard, how));
        return;
      }
    }
    await pause(HEAR_EVERY);
    if (!still(clip)) return;
  }
}
/** The same video, and you haven't gone on to the next screen. */
const still = (clip: Clip) => {
  const d = useDraft.getState();
  return d.clip === clip && d.auto === 'done';
};

/** The draft with what the voiceover changes, except where you've been. */
export function afterHearing(
  d: { steps: Step[]; intro: boolean; description: string; title: string },
  sent: Step[],
  heard: Extract<Heard, { state: 'heard' }>,
  how: How,
): { steps: Step[]; intro: boolean } {
  const now = new Map(d.steps.map((s) => [s.id, s]));
  const original = new Map(now);
  /** The step sent at `i`, if it's still as it was. */
  const same = (i: number) => {
    const s = original.get(sent[i]?.id);
    return s && !s.touched && s.start === sent[i].start ? s : null;
  };
  const gone = new Set<string>();
  const kept = new Set(heard.steps.flatMap((h) => h.of));
  sent.forEach((s, i) => !kept.has(i) && same(i) && gone.add(s.id));
  for (const h of heard.steps) {
    const from = h.of.map(same);
    const [first] = from;
    if (!first || from.includes(null)) continue;
    from.slice(1).forEach((s) => gone.add(s!.id));
    now.set(first.id, {
      ...first,
      start: h.start,
      text: how.written ? first.text : h.text,
      ingredients: how.listed ? first.ingredients : h.ingredients.map(meant),
    });
  }
  for (const { step, ingredient, qty, unit } of heard.differs) {
    const s = same(step);
    if (s) now.set(s.id, { ...now.get(s.id)!, says: { line: ingredient, qty, unit } });
  }
  const steps = d.steps.filter((s) => !gone.has(s.id)).map((s) => now.get(s.id)!);
  // The instructing starts later than it looked: what's before it is an intro.
  if ((placed(steps)[0]?.start ?? 0) > 0)
    return { steps: [newStep(0, { text: d.description || d.title }), ...steps], intro: true };
  return { steps, intro: d.intro };
}
