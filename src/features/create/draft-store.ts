import { create } from 'zustand';

import {
  discardUpload,
  errorText,
  FINE,
  Full,
  Limited,
  logEvent,
  nudge,
  uploadVideo,
  type Access,
  type Address,
  type Cue,
  type Line,
  type Preview,
  type Seen,
  type Timing,
} from '@/data';

import {
  draftVideo,
  dropVideo,
  saveDraft,
  type Did,
  type First,
  type SavedDraft,
} from '@/lib/drafts';
import { sendDrafts } from '@/lib/edits';
import { newStep, placed, splitAt, merge, moveCut, type Step, type StepLine } from '@/lib/steps';
import type { Clip } from '@/lib/use-clip';

import type { SmallFrame } from './read-frames';

export type { Clip };

/** The picked video's trip to the server, which runs while you work on chapters and details. */
export type Upload = {
  progress: number;
  id: string | null;
  /** It isn't going on: `line` says whether it will by itself (`stopped`), or can't (`full`). */
  failed: boolean;
  /** How the sending goes. */
  line: Line;
  /** Where it's going, to go on from there later. */
  address?: Address;
  /** Too many today: trying again won't help. */
  limited?: boolean;
};

type Draft = {
  /** The posted recipe being changed (`edit-post.ts`); none for a new one. */
  postId?: string;
  /** The saved draft this is, once it has been closed and opened again. */
  savedId?: string;
  clip: Clip | null;
  /** The picker is open or the phone is still preparing the picked video. */
  preparing: boolean;
  upload: Upload | null;
  /** How sending what the steps are made of goes. */
  line: Line;
  /** The moment Salt picked for the poster (`cover.ts`). */
  coverAt?: number;
  /** Salt's picks, best first: none yet, or an empty list when it found none. */
  coverPicks?: number[];
  /** You chose it yourself (`thumbnail.ts`), so a pick that comes in later leaves it alone. */
  coverChosen?: boolean;
  /** And off the strip, not from Salt's picks. */
  coverMine?: boolean;
  /** A frame of the video, for the blurred preview while it uploads after publishing. */
  preview?: Preview;
  intro: boolean;
  /** The intro (if there is one) and the steps, in order. */
  steps: Step[];
  /** The recipe's ingredients that no step uses (all of them, when it had no steps). */
  leftover: StepLine[];
  /** Salt filling in the recipe (`split-for-me.ts`), once for a video. After that only you do. */
  auto: 'waiting' | 'working' | 'done' | 'failed';
  /** It failed because you've had your day's worth of Salt's help. */
  limited: boolean;
  /** "Got the recipe written down?" is answered. Until then what Salt finds isn't shown. */
  asked: boolean;
  /** What you pasted or typed there. */
  raw: string;
  /** Your written recipe is being read, or matched to the video. */
  matching: boolean;
  /** What Salt heard and saw in the video, kept for a merge, a split, a paste and timers. */
  heard: Cue[];
  looked: Seen[];
  /** Salt's own version, and what you did to it: only for salt's owner (`lib/edits.ts`). */
  first?: First;
  did: Did[];
  /** The recipe you pasted, for Salt to make the steps by; its own steps stand in if that fails. */
  recipe: { text: string; ingredients: StepLine[] } | null;
  written: Step[];
  /** The amounts are from your recipe. */
  pasted: boolean;
  /** Steps you've watched, or 'all' once you've previewed: their starts stay put. */
  opened: string[] | 'all';
  /** The steps Salt is writing again, after a merge or a split. */
  reworking: string[];
  /** What it's on while it works. */
  phase: 'listening' | 'watching' | 'writing';
  /** The first few things said in the video, once heard. */
  said: string[];
  /** The video's small pictures read so far, about one a second. */
  seen: SmallFrame[];
  /** The words the steps' timing was read from. */
  timingOf: string;
  title: string;
  description: string;
  /** You wrote these yourself: Salt leaves them alone. */
  titled: boolean;
  described: boolean;
  /** So is this, by you or the recipe you pasted. */
  served: boolean;
  serves: number;
  access: Access;
  /** Sample only: payouts are set up in the backend later. */
};

type Actions = {
  /** Takes the timing read from the chapters' words, in order; yours stays where you changed it. */
  setRead: (of: string, read: (Timing | null)[]) => void;
  /** Opens the chapters screen before the video is ready: it shows a skeleton until `start`. */
  prepare: () => void;
  start: (clip: Clip) => void;
  /** Carries on with a saved draft. */
  resume: (saved: SavedDraft) => void;
  /**
   * Uploads the clip's file in the background, tracking progress in `upload`: at once, or when what the steps are made of has gone
   * (`letVideoGo`). One that had stopped goes on from where it was.
   */
  startUpload: () => void;
  /** Answers "you say 2 tsp in the video": use what you said, or keep what you wrote. */
  answer: (id: string, use: boolean) => void;
  split: (t: number) => void;
  /** Moves where a step starts. */
  move: (id: string, t: number) => void;
  /** Joins a chapter to its neighbour, both by their place in the video. */
  merge: (from: number, into: number) => void;
  describe: (id: string, text: string) => void;
  listIngredients: (id: string, ingredients: StepLine[]) => void;
  /** Your own timing for a step; null: no timer. */
  setTiming: (id: string, timing: Timing | null) => void;
  setIntro: (intro: boolean) => void;
  set: (patch: Partial<Pick<Draft, 'title' | 'description' | 'serves' | 'access'>>) => void;
  reset: () => void;
};

const blank: Draft = {
  postId: undefined,
  savedId: undefined,
  clip: null,
  preparing: false,
  upload: null,
  line: FINE,
  coverAt: undefined,
  coverPicks: undefined,
  coverChosen: undefined,
  coverMine: undefined,
  preview: undefined,
  intro: true,
  steps: [],
  leftover: [],
  auto: 'waiting',
  limited: false,
  asked: false,
  raw: '',
  matching: false,
  heard: [],
  looked: [],
  first: undefined,
  did: [],
  recipe: null,
  written: [],
  pasted: false,
  opened: [],
  reworking: [],
  phase: 'listening',
  said: [],
  seen: [],
  timingOf: '',
  title: '',
  description: '',
  titled: false,
  described: false,
  served: false,
  serves: 4,
  access: 'free',
};

/** A number with no unit in a recipe is meant ("2 eggs"): nothing to ask. */
export const meant = (line: StepLine): StepLine =>
  line.qty !== null && !line.unit ? { ...line, counted: true } : line;

/** A posted step whose words change: its timer is read from them again. */
const reread = ({ timing }: Step): Pick<Step, 'timing'> => ({
  timing: timing?.posted ? { timing: timing.timing } : timing,
});

const change = (steps: Step[], id: string, patch: Partial<Step>) =>
  steps.map((s) => (s.id === id ? { ...s, ...patch } : s));

/** Notes what you did, beside Salt's own version if that's kept. Dragging a cut is one move. */
export const noted = (d: Pick<Draft, 'first' | 'did'>, now: Did): Pick<Draft, 'did'> => {
  const last = d.did.at(-1);
  const same = now.did === 'move' && last?.did === 'move' && last.id === now.id;
  return { did: d.first ? [...(same ? d.did.slice(0, -1) : d.did), now] : d.did };
};

/** The steps as they're published: ingredients nobody placed go on the first there is. */
export function homeless(d: Pick<Draft, 'steps' | 'leftover' | 'intro'>): Step[] {
  const first = placed(d.steps)[d.intro ? 1 : 0];
  if (!first || !d.leftover.length) return d.steps;
  return change(d.steps, first.id, { ingredients: [...first.ingredients, ...d.leftover] });
}

/** The recipe being created. Used only by the create feature. */
let running: { controller: AbortController; done: Promise<string> } | null = null;
/** It waits for what the steps are made of: a weak connection carries one of the two at a time. */
let held = false;
/** Listeners for uploads handed off to finish after publishing (see `handOffUpload`). */
const handedOff = new WeakMap<AbortController, (line: Line) => void>();

const stopUpload = () => {
  held = false;
  running?.controller.abort();
  // Already finished: the video has no recipe to go to, so it comes off the server too.
  running?.done.then(
    (id) => void discardUpload(id),
    () => undefined,
  );
  running = null;
};

function sendVideo(weak = false) {
  const { clip, upload } = useDraft.getState();
  if (!clip?.uri) return;
  stopUpload();
  const controller = new AbortController();
  const mine = (patch: Partial<Upload>) => {
    if (running?.controller !== controller) return;
    useDraft.setState((d) => ({ upload: { ...(d.upload ?? NEW), ...patch } }));
  };
  const address = upload?.address;
  useDraft.setState({ upload: { ...NEW, address } });
  const done = uploadVideo(clip.uri, {
    ...{ address, weak, signal: controller.signal },
    onAddress: (to) => mine({ address: to }),
    onLine: (line) => {
      const progress = line.total ? line.sent / line.total : 0;
      mine({ progress, line, failed: line.is === 'stopped' });
      handedOff.get(controller)?.(line);
    },
  });
  running = { controller, done };
  done.then(
    (id) => mine({ id, progress: 1, failed: false }),
    (e: unknown) => {
      if (!controller.signal.aborted) logEvent('error', 'upload', errorText(e));
      const full = e instanceof Full;
      mine({ failed: true, limited: e instanceof Limited, ...(full && { line: FULL }) });
    },
  );
}
const NEW: Upload = { progress: 0, id: null, failed: false, line: FINE };
const FULL: Line = { ...FINE, is: 'full' };

/** What the steps are made of has gone, or won't: the video's turn. `weak`: that had trouble. */
export const letVideoGo = (weak = false) => {
  if (held) sendVideo(weak);
};

/**
 * Publishing before the upload finishes: lets the running upload carry on after the draft is
 * cleared (starting it if it isn't running). Returns the file, how far it is, the upload's
 * promise (settled if it has finished) and a way to listen to it; null when there's nothing to upload (sample clips).
 */
export function handOffUpload(): {
  uri: string;
  progress: number;
  done: Promise<string>;
  listen: (onLine: (line: Line) => void) => void;
} | null {
  const { clip, upload } = useDraft.getState();
  if (!clip?.uri) return null;
  if (running && upload?.line.is === 'stopped') nudge();
  else if (!running || upload?.failed) sendVideo();
  const r = running;
  if (!r) return null;
  running = null; // the next draft (or reset) mustn't stop it
  const progress = useDraft.getState().upload?.progress ?? 0;
  return { uri: clip.uri, progress, done: r.done, listen: (fn) => handedOff.set(r.controller, fn) };
}

export const useDraft = create<Draft & Actions>()((set, get) => ({
  ...blank,
  prepare: () => {
    stopUpload();
    set({ ...blank, preparing: true, steps: [newStep(0)] });
  },
  start: (clip) => {
    stopUpload();
    // The phone was still preparing it: what you wrote meanwhile stays.
    if (get().preparing) return set({ clip, preparing: false });
    set({ ...blank, clip, steps: [newStep(0)] });
  },
  resume: (saved) => {
    stopUpload();
    const { id, duration, intro, steps } = saved;
    const { title, description, serves, access, leftover = [], raw = '' } = saved;
    const { toSplit, asking, library, heard = [], looked = [], first, did = [] } = saved;
    const { coverAt, coverPicks, coverChosen, coverMine, served = false } = saved;
    set({
      ...blank,
      savedId: id,
      clip: { uri: draftVideo(saved), duration, library },
      ...{ intro, steps, title, serves, served, access, leftover, heard, looked, first, did },
      ...{ coverAt, coverChosen, coverMine },
      // It found none: it tries again (`openCover`).
      coverPicks: coverPicks?.length ? coverPicks : undefined,
      // Older drafts said what the recipe is in the intro's words.
      description: description || (intro ? (placed(steps)[0]?.text ?? '') : ''),
      ...{ auto: toSplit ? 'waiting' : 'done', raw },
      // What you wrote wasn't matched to the video yet: that screen again.
      asked: !asking && !(toSplit && raw),
      pasted: Boolean(raw) && !asking && !toSplit,
      upload: saved.upload ? { ...NEW, address: saved.upload } : null,
    });
    get().startUpload();
  },
  startUpload: () => {
    const { clip, auto, upload } = get();
    if (!clip?.uri) return;
    if (running && upload?.line.is === 'stopped') return nudge();
    if (auto !== 'waiting' && auto !== 'working') return sendVideo();
    stopUpload();
    held = true;
    set({ upload: { ...NEW, address: upload?.address } });
  },
  answer: (id, use) =>
    set((d) => ({
      steps: d.steps.map((s) => {
        if (s.id !== id || !s.says) return s;
        const { line, qty, unit } = s.says;
        const ingredients = use
          ? s.ingredients.map((l, i) => (i === line ? meant({ name: l.name, qty, unit }) : l))
          : s.ingredients;
        return { ...s, ingredients, touched: true, says: undefined };
      }),
    })),
  split: (t) =>
    set((d) => ({
      steps: splitAt(d.steps, t, d.clip?.duration ?? 0),
      ...noted(d, {
        ...{ did: 'split', at: t },
        id: placed(d.steps).findLast((s) => s.start <= t)?.id ?? '',
      }),
    })),
  move: (id, t) =>
    set((d) => ({
      steps: moveCut(d.steps, id, t, d.clip?.duration ?? 0),
      ...noted(d, { did: 'move', id, to: t }),
    })),
  merge: (from, into) =>
    set((d) => ({
      ...merge(d, from, into),
      ...noted(d, { did: 'merge', ids: [from, into].map((i) => placed(d.steps)[i]?.id ?? '') }),
    })),
  describe: (id, text) =>
    set((d) => ({
      steps: d.steps.map((s) =>
        s.id === id ? { ...s, ...reread(s), text, touched: true, typed: true } : s,
      ),
    })),
  listIngredients: (id, ingredients) =>
    set((d) => ({ steps: change(d.steps, id, { ingredients, touched: true }) })),
  setTiming: (id, timing) =>
    set((d) => ({ steps: change(d.steps, id, { timing: { timing, mine: true } }) })),
  setRead: (of, read) =>
    set((d) => {
      // Read in the video's order, as the chapters were.
      const byId = new Map(placed(d.steps).map((s, i) => [s.id, read[i] ?? null]));
      return {
        timingOf: of,
        // Salt's own timers, while the words are still its own.
        ...(d.first && {
          first: {
            ...d.first,
            steps: d.first.steps.map((f) => {
              const now = d.steps.find((s) => s.id === f.id);
              const timing = byId.get(f.id);
              return timing && now?.text === f.text ? { ...f, timing: { timing } } : f;
            }),
          },
        }),
        steps: d.steps.map((s) => {
          const timing = byId.get(s.id) ?? null;
          if (!s.timing?.mine) return { ...s, timing: { timing } };
          // Steps may have moved since you changed this one: what it needs comes from the new read.
          const { timing: yours } = s.timing;
          const needs = timing?.needs ?? yours?.needs ?? [];
          return { ...s, timing: { mine: true, timing: yours && { ...yours, needs } } };
        }),
      };
    }),
  setIntro: (intro) =>
    set((d) => {
      // Nothing goes in during an intro: what the step had asks for another.
      const first = placed(d.steps)[0];
      if (!intro || !first) return { intro };
      return {
        intro,
        steps: change(d.steps, first.id, { ingredients: [], touched: true }),
        leftover: [...d.leftover, ...first.ingredients],
      };
    }),
  set: (patch) =>
    set({
      ...patch,
      ...(patch.title !== undefined && { titled: true }),
      ...(patch.description !== undefined && { described: true }),
      ...(patch.serves !== undefined && { served: true }),
    }),
  reset: () => {
    stopUpload();
    set(blank);
  },
}));

/** Whether there's anything to keep: a video just picked, with nothing done to it, isn't. */
const begun = (d: Draft) =>
  // Before you've answered, only what Salt has finished counts.
  Boolean(d.savedId || d.raw.trim()) || ((d.asked || d.auto === 'done') && filled(d));

const filled = (d: Draft) =>
  Boolean(d.title.trim() || d.description.trim()) ||
  d.steps.length > 1 ||
  // Failing, Salt takes the intro away itself.
  (!d.intro && d.auto !== 'failed') ||
  d.steps.some((s) => s.text.trim() || s.ingredients.length);

/**
 * Closing before publishing: stops the upload and keeps the recipe as a draft. Resolves with
 * whether there was anything to keep, and whether it was a draft before; the draft in progress is cleared once the screen has gone.
 */
export async function closeDraft(owner: string): Promise<{ kept: boolean; again: boolean }> {
  const d = useDraft.getState();
  const {
    clip,
    title,
    description,
    serves,
    served,
    access,
    leftover,
    raw,
    heard,
    looked,
    first,
    did,
    coverAt,
    coverPicks,
    coverChosen,
    coverMine,
  } = d;
  const again = Boolean(d.savedId);
  // A posted recipe is never a draft: what wasn't saved goes.
  const post = Boolean(d.postId);
  // Half a split isn't kept: it starts over when you open it again. What you wrote stays.
  const making =
    ['waiting', 'working'].includes(d.auto) || (d.auto === 'failed' && d.line.is === 'stopped');
  const half = d.matching || (making && !d.steps.some((s) => s.touched));
  stopUpload();
  // Not at once: the screen is still sliding away. Skipped if another recipe has begun.
  setTimeout(() => {
    if (useDraft.getState().clip === clip) useDraft.getState().reset();
  }, 500);
  if (!clip || post || !begun(d)) {
    dropVideo(clip?.uri);
    return { kept: false, again };
  }
  await saveDraft({
    ...{ id: d.savedId, owner, uri: clip.uri, duration: clip.duration },
    ...{ library: clip.library, raw, heard, looked },
    ...{ title, description, serves, served, access, leftover },
    ...{ coverAt, coverPicks, coverChosen, coverMine },
    ...(half || d.auto === 'waiting'
      ? { steps: [newStep(0)], intro: true, toSplit: true }
      : { steps: d.steps, intro: d.intro, first, did }),
    ...(!d.asked && { asking: true as const }),
    // Finished, it goes, to make room; on its way, it goes on from there.
    upload: d.upload?.id ? undefined : d.upload?.address,
  });
  void sendDrafts();
  return { kept: true, again };
}
