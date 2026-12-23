import { errorText, hearSound, listenTo, logEvent, splitVideo, type Cue, type Heard } from '@/data';
import { newStep, placed, waiting, type Step, type StepLine } from '@/lib/steps';

import { meant, settle, useDraft, type Clip } from './draft-store';
import { readFrames, type SmallFrame } from './read-frames';
import { readSound } from './read-sound';

/**
 * Salt's first go at a new recipe: places the written steps in the video, or writes them, and
 * suggests ingredients. It goes by the pictures and by what's said, both worked out while you're
 * still writing the recipe, and shows one finished answer: after that only you change it.
 */

type Ahead = { uri: string; frames: Promise<SmallFrame[]>; voice: Promise<Cue[]> };
/** What's being read, or has been, of the video picked last. */
let ahead: Ahead | null = null;

/** Starts reading a video's pictures and sound, unless that's been done. */
export function prepare({ uri, duration }: Clip): Ahead | null {
  if (!uri) return null;
  if (ahead?.uri === uri) return ahead;
  const mine: Ahead = {
    uri,
    frames: readFrames(uri, duration),
    voice: voiceIn(uri, duration),
  };
  ahead = mine;
  // A failure isn't kept: asked again, it tries again.
  mine.frames.catch(() => {
    if (ahead === mine) ahead = null;
  });
  return mine;
}

/** What's said in the video, with times in the video. Never throws: without it, pictures do. */
async function voiceIn(uri: string, duration: number): Promise<Cue[]> {
  const began = Date.now();
  try {
    const sound = await readSound(uri);
    const copied = Date.now() - began;
    if (!sound) return [];
    const cues = await hearSound(sound.bytes);
    logEvent('info', 'sound', `heard ${cues.length} sentences`, {
      ...{ duration, copyMs: copied, ms: Date.now() - began },
      kilobytes: Math.round(sound.bytes.length / 1000),
    });
    return cues.map((c) => ({ ...c, start: c.start + sound.shift, end: c.end + sound.shift }));
  } catch (e) {
    logEvent('error', 'sound', errorText(e), { duration, ms: Date.now() - began });
    return [];
  }
}

const plain = ({ qty, unit, name, guess }: StepLine): StepLine => ({
  ...{ qty, unit, name },
  ...(guess && { guess }),
});
const pause = (ms: number) => new Promise<void>((next) => setTimeout(next, ms));
/** Milliseconds between cuts dropping onto the strip. */
const DROP = 130;
/** How long the voiceover, and then checking against it, may keep you waiting after the pictures. */
const LATE = 10_000;
/** `late` once it has taken too long. */
const inTime = <T>(answer: Promise<T>, late: T) =>
  Promise.race([answer, pause(LATE).then(() => late)]);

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
  const began = Date.now();
  const listed = leftover.length > 0 || written.some((w) => w.ingredients.length > 0);
  try {
    const read = prepare(clip);
    const frames = read ? await read.frames : [];
    const framesMs = Date.now() - began;
    const found = await splitVideo({
      ...{ frames, length: clip.duration, title, leftover: leftover.map(plain) },
      written: written.map(({ text, ingredients }) => ({
        ...{ text, ingredients: ingredients.map(plain) },
      })),
    });
    const splitMs = Date.now() - began;
    const cues = read ? await inTime(read.voice, []) : [];
    const checked: Heard | null = cues.length
      ? await inTime(
          listenTo({
            ...{ cues, length: clip.duration, steps: found.steps },
            ...{ written: written.length > 0, listed },
          }).catch((e: unknown) => {
            logEvent('error', 'split', `listening: ${errorText(e)}`);
            return null;
          }),
          null,
        )
      : null;
    // How long you'd wait after the recipe box, and where it goes.
    if (read)
      logEvent('info', 'split', checked ? 'pictures and voice' : 'pictures only', {
        ...{ duration: clip.duration, framesMs, splitMs, ms: Date.now() - began },
        ...{ sentences: cues.length, steps: (checked ?? found).steps.length },
      });
    if (!mine()) return;
    // You've begun splitting it yourself: yours stay.
    if (placed(useDraft.getState().steps).length > 1) return useDraft.setState({ auto: 'done' });

    const made = (checked ?? found).steps.map(({ start, sure, text, ingredients }, i): Step => {
      const own = written[i] ?? newStep(null, { text });
      const check = sure || start === 0 ? undefined : true;
      const differs = checked?.differs.find((d) => d.step === i);
      const says = differs && { line: differs.ingredient, qty: differs.qty, unit: differs.unit };
      return { ...own, start, check, says, ingredients: ingredients.map(meant) };
    });
    const theirs = new Set(written.map((w) => w.id));
    useDraft.setState((d) => {
      const intro = made[0].start !== 0;
      const about = found.description || found.title || d.description || d.title;
      const opening = d.steps
        .filter((s) => !theirs.has(s.id))
        .map((s) => (s.text || s.touched ? s : { ...s, text: about }));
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
    useDraft.setState((d) => ({
      ...settle(d),
      auto: 'done',
      made: { steps: !written.length, ingredients: !listed },
    }));
  } catch (e) {
    logEvent('error', 'split', errorText(e));
    if (mine()) useDraft.setState((d) => ({ ...settle(d), auto: 'failed' }));
  } finally {
    // Used; a few megabytes for nothing otherwise.
    if (ahead?.uri === clip.uri) ahead = null;
  }
}
