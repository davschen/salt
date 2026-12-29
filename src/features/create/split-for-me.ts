import {
  errorText,
  FINE,
  goesOn,
  hearSound,
  Limited,
  logEvent,
  lookAt,
  newTrip,
  nudge,
  splitVideo,
  Stopped,
  underWay,
  useMe,
  useOnline,
  online,
  whenOnline,
  type Cue,
  type Seen,
  type Trip,
} from '@/data';
import type { First } from '@/lib/drafts';
import { newStep, placed, type Step, type StepLine } from '@/lib/steps';

import { chooseCover } from './cover';
import { letVideoGo, meant, useDraft, type Clip } from './draft-store';
import { exactCuts } from './exact-cuts';
import { readFrames, type SmallFrame } from './read-frames';
import { readSound, type Sound } from './read-sound';
import { cutsOf } from './use-cuts';

/**
 * Salt fills in a new recipe: it writes down what's said in the video and what it shows, and makes
 * the steps and ingredients from those, the pictures and the recipe you pasted. Each step shows as
 * soon as it's settled, and from then on only you change it.
 */

type Read = {
  uri: string;
  /** What carries all of it (`trip.ts`). */
  trip: Trip;
  frames: Promise<SmallFrame[]>;
  /** What's said, and what's seen. */
  voice: () => Promise<Cue[]>;
  looks: () => Promise<Seen[]>;
  /** What has come stays; what's missing is asked for again. */
  again: () => void;
};
/** What's being read, or has been, of the video picked last. A few megabytes, so not for longer. */
let reading: Read | null = null;
useDraft.subscribe((d) => {
  if (!d.clip) reading = null;
});

/** Does it once, however often it's asked, until a failure is taken back with `again`. */
function kept<T>(work: () => Promise<T>) {
  let [answer, failed] = [null as Promise<T> | null, false];
  const get = () =>
    (answer ??= work().catch((e: unknown) => {
      failed = true;
      throw e;
    }));
  const again = () => {
    if (failed) [answer, failed] = [null, false];
  };
  return { get, again };
}

/** A video's pictures and what's said in it, read once however often it's asked. */
function read({ uri, duration }: Clip): Read | null {
  if (!uri) return null;
  if (reading?.uri === uri) return reading;
  const onFrames = (seen: SmallFrame[]) =>
    useDraft.setState((d) => (d.clip?.uri === uri ? { seen } : {}));
  const trip = newTrip((line) => {
    if (reading?.trip === trip) useDraft.setState({ line });
  });
  // The sound goes first: it's small, and the steps go by it most.
  const sound = kept(() => copied(uri, duration));
  const voice = kept(async () => voiceIn(await sound.get(), trip));
  const parts: ReturnType<typeof kept<Seen[]>>[] = [];
  const frames = readFrames(uri, duration, onFrames, (big) => {
    const part = kept(() => sound.get().then(() => looked(big, trip)));
    parts.push(part);
    part.get().catch(() => {}); // `looks` hears of it
  });
  const mine: Read = {
    ...{ uri, trip, frames, voice: voice.get },
    looks: () =>
      frames.then(async () => (await Promise.all(parts.map((part) => part.get()))).flat()),
    again: () => {
      for (const each of [voice, ...parts]) each.again();
      trip.again();
    },
  };
  reading = mine;
  voice.get().catch(() => {});
  // A failure isn't kept: asked again, it tries again.
  mine.frames.catch(() => {
    if (reading === mine) reading = null;
  });
  return mine;
}

/** What a part of the video shows. Only throws when the connection has gone: without it for another reason, the small pictures do. */
async function looked(big: SmallFrame[], trip: Trip): Promise<Seen[]> {
  const began = Date.now();
  try {
    const seen = await lookAt(big, trip);
    logEvent('info', 'look', `${big.length} pictures, ${seen.length} lines`, {
      ms: Date.now() - began,
    });
    return seen;
  } catch (e) {
    logEvent('error', 'look', errorText(e), { ms: Date.now() - began });
    if (e instanceof Stopped) throw e;
    return [];
  }
}

type Copied = { sound: Sound | null; duration: number; copyMs: number };
/** The video's sound by itself. Never throws: without it, the pictures do. */
async function copied(uri: string, duration: number): Promise<Copied> {
  const began = Date.now();
  const sound = await readSound(uri).catch((e: unknown) => {
    logEvent('error', 'sound', errorText(e), { duration, ms: Date.now() - began });
    return null;
  });
  void underWay('sound copied');
  return { sound, duration, copyMs: Date.now() - began };
}

/** What's said in the video, with times in the video. Throws like `looked`. */
async function voiceIn({ sound, duration, copyMs }: Copied, trip?: Trip): Promise<Cue[]> {
  if (!sound) return [];
  const began = Date.now();
  try {
    const cues = await hearSound(sound.bytes, trip);
    logEvent('info', 'sound', `heard ${cues.length} sentences`, {
      ...{ duration, copyMs, ms: Date.now() - began },
      kilobytes: Math.round(sound.bytes.length / 1000),
    });
    return cues.map((c) => ({ ...c, start: c.start + sound.shift, end: c.end + sound.shift }));
  } catch (e) {
    logEvent('error', 'sound', errorText(e), { duration, ms: Date.now() - began });
    if (e instanceof Stopped) throw e;
    return [];
  }
}

/** What's said in the video, heard now if it wasn't yet. Never throws. */
export async function heardIn({
  uri,
  duration,
}: {
  uri: string;
  duration: number;
}): Promise<Cue[]> {
  const { heard, postId } = useDraft.getState();
  // A posted recipe's video is streamed: there's no file to read the sound from.
  if (reading?.uri !== uri && (heard.length || postId)) return heard;
  const voice = reading?.uri === uri ? reading.voice() : copied(uri, duration).then(voiceIn);
  return voice.catch(() => []);
}

export const plain = ({ qty, unit, name, guess }: StepLine): StepLine => ({
  ...{ qty, unit, name },
  ...(guess && { guess }),
});
/** How long the voiceover may keep you waiting where the steps are there already. */
const LATE = 10_000;
/** `late` once it has taken too long. The time without a connection doesn't count. */
export const inTime = <T>(answer: Promise<T>, late: T) =>
  Promise.race([answer, new Promise<T>((next) => wait(() => next(late)))]);
const wait = (late: () => void) => {
  setTimeout(() => {
    if (useOnline.getState().offline) void online().then(() => wait(late));
    else late();
  }, LATE);
};

/** The split that's running. Another one, for the steps you pasted, takes over from it. */
let latest: AbortController | null = null;

/** Never throws. Does nothing unless the draft is waiting for it. */
export async function splitForMe() {
  const { clip, auto, recipe, written, title, titled } = useDraft.getState();
  if (auto !== 'waiting' || !clip) return;
  latest?.abort();
  const stop = new AbortController();
  latest = stop;
  useDraft.setState({
    ...{ auto: 'working', phase: 'listening', intro: true },
    steps: [newStep(0)],
    // Salt's own version, kept beside yours for salt's owner.
    first: useMe.getState().owner
      ? { title: '', description: '', intro: true, steps: [], leftover: [] }
      : undefined,
    did: [],
  });
  /** Adds to Salt's own version, whatever you've changed meanwhile. */
  const made = (add: (first: First) => Partial<First>) =>
    useDraft.setState(({ first }) => ({ first: first && { ...first, ...add(first) } }));
  const mine = () => {
    const d = useDraft.getState();
    const still = latest === stop && d.clip === clip && d.auto === 'working';
    if (!still) stop.abort();
    return still;
  };
  const began = Date.now();
  const since = () => Date.now() - began;
  /** The steps' ids, in the answer's order. */
  const ids: string[] = [];
  let ended = false;
  let cuts: number[] = [];
  let [framesMs, voiceMs, looksMs, first] = [0, 0, 0, 0];

  /** Changes a step, unless you've been there. */
  const fill = (index: number, patch: (step: Step) => Partial<Step>) =>
    useDraft.setState((d) => ({
      steps: d.steps.map((s) =>
        s.id === ids[index] ? { ...s, pending: undefined, ...(s.touched ? {} : patch(s)) } : s,
      ),
    }));

  try {
    const video = read(clip);
    video?.voice().then(
      (cues) => {
        if (!mine()) return;
        const said = cues.slice(0, 6).map((c) => c.text);
        useDraft.setState((d) => ({ said, phase: d.phase === 'listening' ? 'watching' : d.phase }));
      },
      () => {},
    );
    const frames = video ? await video.frames : [];
    framesMs = since();
    const cues = video ? await video.voice() : [];
    voiceMs = since();
    const seen = video ? await video.looks() : [];
    looksMs = since();
    if (!mine()) return;
    // On a good connection the video needn't wait for the last of it.
    if (!video || video.trip.roomy()) letVideoGo();
    useDraft.setState({ phase: 'watching', heard: cues, looked: seen });
    void underWay('asking for the steps');

    const ask = () =>
      splitVideo(
        {
          ...{ frames, cues, seen, length: clip.duration },
          title: titled ? title : '',
          recipe: recipe && { text: recipe.text, ingredients: recipe.ingredients.map(plain) },
        },
        (line) => {
          if (!mine()) return;
          if (line.type === 'recipe') {
            made(() => ({ title: line.title, description: line.description }));
            useDraft.setState((d) => ({
              title: d.titled ? d.title : line.title,
              description: d.described ? d.description : line.description,
            }));
          } else if (line.type === 'serves') {
            useDraft.setState((d) => (d.served ? {} : { serves: line.serves }));
          } else if (line.type === 'step') {
            // Asked again, it starts over: what's already there stays.
            if (line.index < ids.length) return;
            first ||= since();
            // Where the shots change, by the time the last step is there.
            if (!line.index && clip.uri) void cutsOf(clip.uri, frames);
            const { sure, text } = line;
            const least =
              (useDraft.getState().steps.find((s) => s.id === ids.at(-1))?.start ?? -1) + 1;
            const start = Math.max(line.start, least);
            const step: Step = {
              ...newStep(null),
              ...{ start, text, check: sure || !start ? undefined : (true as const) },
              ingredients: line.ingredients.map(meant),
            };
            ids.push(step.id);
            made((f) => ({
              intro: line.index ? f.intro : start > 0,
              steps: [
                ...f.steps,
                { id: step.id, start, text, ingredients: step.ingredients, timing: null },
              ],
            }));
            useDraft.setState((d) => {
              const others = d.steps.filter((s) => s.id !== step.id);
              // The first says whether the video has an intro; without one, it takes its place.
              if (line.index > 0) return { steps: [...others, step] };
              const steps = start ? others : others.filter((s) => s.start !== 0);
              return { intro: start > 0, phase: 'writing', steps: [...steps, step] };
            });
          } else if (line.type === 'differs') {
            const { ingredient, qty, unit } = line;
            fill(line.step, () => ({ says: { line: ingredient, qty, unit } }));
          } else {
            ended = line.type === 'done';
            if (line.type === 'done') {
              cuts = line.cuts;
              useDraft.setState({ leftover: line.leftover.map(meant) });
              made(() => ({ leftover: line.leftover.map(meant) }));
            }
          }
        },
        stop.signal,
        video?.trip,
      );
    // No connection at all: it waits, and starts by itself when there is one.
    await whenOnline(ask, mine);
    if (!mine()) return;
    if (!ended) throw new Error('The answer was cut short');
    const all = useDraft.getState().steps.flatMap((s) => s.ingredients);
    if (video)
      logEvent('info', 'split', cues.length ? 'pictures and voice' : 'pictures only', {
        ...{ duration: clip.duration, framesMs, voiceMs, looksMs, first, ms: since() },
        ...{ sentences: cues.length, seen: seen.length, steps: ids.length },
        ...video.trip.notes(),
        ...{ ingredients: all.length, unmeasured: all.filter((i) => i.qty === null).length },
        // Steps that say to add something, and list nothing: an ingredient may be missing.
        bare: useDraft
          .getState()
          .steps.flatMap((s, i) => (/\badd\b/i.test(s.text) && !s.ingredients.length ? [i] : [])),
      });
    void underWay('steps ready');
    video?.trip.over();
    letVideoGo(video?.trip.roomy() === false);
    useDraft.setState({ auto: 'done' });
    if (!clip.uri) useDraft.setState({ coverPicks: [] });
    else if (!useDraft.getState().coverPicks) void chooseCover(clip.uri, frames, cuts);
    if (clip.uri) void exactCuts(clip.uri, frames, cues);
  } catch (e) {
    logEvent('error', 'split', errorText(e), {
      ...{ framesMs, voiceMs, first, ms: since() },
      ...reading?.trip.notes(),
    });
    if (!mine()) return;
    // The connection's back: it goes on by itself, with all that had come. Otherwise the video needn't wait any longer.
    if (e instanceof Stopped)
      void goesOn().then(() => {
        const { clip: now, auto: is, steps } = useDraft.getState();
        if (now !== clip || is !== 'failed') return;
        if (steps.some((s) => s.touched)) letVideoGo(true);
        else tryAgain();
      });
    else letVideoGo();
    // What came stays. Steps you wrote that have no place yet get one, spread over what's left.
    useDraft.setState((d) => {
      // None came: those you pasted.
      const lost = ids.length ? [] : written;
      const from = placed(d.steps).at(-1)?.start ?? 0;
      const each = (clip.duration - from) / (lost.length + 1);
      const spread = lost.map((s, i): Step => ({
        ...s,
        start: from + each * (i + 1),
        check: true,
      }));
      const steps = [...placed(d.steps), ...spread];
      return {
        auto: 'failed',
        limited: e instanceof Limited,
        steps,
        ...(steps.length === 1 && { intro: false }),
      };
    });
  }
}

/** Salt tries again, with what has come of the video already. */
export function tryAgain() {
  reading?.again();
  useDraft.setState({ auto: 'waiting', line: FINE });
  nudge();
  void splitForMe();
}
