import { create } from 'zustand';

import {
  discardUpload,
  errorText,
  logEvent,
  readRecipe,
  uploadVideo,
  type Access,
  type Preview,
  type Timing,
} from '@/data';

import { draftVideo, saveDraft, type SavedDraft } from '@/lib/drafts';
import { newStep, placed, splitAt, merge, moveCut, type Step, type StepLine } from '@/lib/steps';
import type { Clip } from '@/lib/use-clip';

export type { Clip };

/** What Salt filled in, for the line that says so. */
export type Made = { steps: boolean; ingredients: boolean };

/** The picked video's trip to the server, which runs while you work on chapters and details. */
export type Upload = { progress: number; id: string | null; failed: boolean };

type Draft = {
  /** The saved draft this is, once it has been closed and opened again. */
  savedId?: string;
  clip: Clip | null;
  /** The picker is open or the phone is still preparing the picked video. */
  preparing: boolean;
  upload: Upload | null;
  /** A frame of the video, for the blurred preview while it uploads after publishing. */
  preview?: Preview;
  intro: boolean;
  /** The intro (if there is one) and the steps, in order. */
  steps: Step[];
  /** What's in the recipe box. */
  recipe: string;
  /** How reading it is going; null: not asked yet, or changed since. */
  reading: 'reading' | 'done' | 'not-recipe' | 'failed' | null;
  /** The recipe's ingredients that no step uses (all of them, when it had no steps). */
  leftover: StepLine[];
  /**
   * Salt splitting the video for you (`split-for-me.ts`): once, when the chapters open. After
   * Next it's `settled`, and Salt changes nothing more by itself.
   */
  auto: 'waiting' | 'working' | 'done' | 'failed' | 'settled';
  /** Steps found, still to drop onto the strip. */
  dropping: Step[];
  made: Made | null;
  /** The words the steps' timing was read from. */
  timingOf: string;
  title: string;
  description: string;
  serves: number;
  access: Access;
  /** Publish the amounts Salt estimated too; otherwise those say "As needed". */
  estimates: boolean;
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
  /** Uploads the clip's file in the background, tracking progress in `upload`. */
  startUpload: () => void;
  setRecipe: (recipe: string) => void;
  /** Has the recipe box made into steps, which arrive one at a time. Never throws. */
  readRecipe: () => Promise<void>;
  /** Gives up on reading: back to the box as it was. */
  stopReading: () => void;
  /** On to the video without what's in the box. */
  skipRecipe: () => void;
  settleSteps: () => void;
  /** You're about to change this step: it's yours now. */
  touch: (id: string) => void;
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
  set: (
    patch: Partial<Pick<Draft, 'title' | 'description' | 'serves' | 'access' | 'estimates'>>,
  ) => void;
  reset: () => void;
};

const blank: Draft = {
  savedId: undefined,
  clip: null,
  preparing: false,
  upload: null,
  preview: undefined,
  intro: true,
  steps: [],
  recipe: '',
  reading: null,
  leftover: [],
  auto: 'waiting',
  dropping: [],
  made: null,
  timingOf: '',
  title: '',
  description: '',
  serves: 4,
  access: 'free',
  estimates: false,
};

/** A number with no unit in a recipe is meant ("2 eggs"): nothing to ask. */
export const meant = (line: StepLine): StepLine =>
  line.qty !== null && !line.unit ? { ...line, counted: true } : line;

const change = (steps: Step[], id: string, patch: Partial<Step>) =>
  steps.map((s) => (s.id === id ? { ...s, ...patch } : s));

/**
 * Ingredients no step uses go on the first step there is to put them on (an intro has none), so
 * nothing you pasted is lost.
 */
export function settle(
  d: Pick<Draft, 'steps' | 'leftover' | 'intro'>,
): Pick<Draft, 'steps' | 'leftover'> {
  const first = placed(d.steps)[d.intro ? 1 : 0];
  if (!first || !d.leftover.length) return { steps: d.steps, leftover: d.leftover };
  const ingredients = [...first.ingredients, ...d.leftover];
  return { steps: change(d.steps, first.id, { ingredients }), leftover: [] };
}

/** The reading going on, if any. */
let reader: AbortController | null = null;
const stopReader = () => {
  reader?.abort();
  reader = null;
};

/** The recipe being created. Used only by the create feature. */
let running: { controller: AbortController; done: Promise<string> } | null = null;
/** Progress listeners for uploads handed off to finish after publishing (see `handOffUpload`). */
const handedOff = new WeakMap<AbortController, (fraction: number) => void>();

const stopUpload = () => {
  running?.controller.abort();
  // Already finished: the video has no recipe to go to, so it comes off the server too.
  running?.done.then(
    (id) => void discardUpload(id),
    () => undefined,
  );
  running = null;
};

/**
 * Publishing before the upload finishes: lets the running upload carry on after the draft is
 * cleared (starting it if it isn't running). Returns the file, how far it is, the upload's
 * promise (settled if it has finished) and a way to listen to its progress; null when there's nothing to upload (sample clips).
 */
export function handOffUpload(): {
  uri: string;
  progress: number;
  done: Promise<string>;
  listen: (onProgress: (fraction: number) => void) => void;
} | null {
  const d = useDraft.getState();
  const uri = d.clip?.uri;
  if (!uri) return null;
  if (!running || d.upload?.failed) d.startUpload();
  const r = running;
  if (!r) return null;
  running = null; // the next draft (or reset) mustn't stop it
  const progress = useDraft.getState().upload?.progress ?? 0;
  return { uri, progress, done: r.done, listen: (fn) => handedOff.set(r.controller, fn) };
}

export const useDraft = create<Draft & Actions>()((set, get) => ({
  ...blank,
  prepare: () => {
    stopUpload();
    stopReader();
    set({ ...blank, preparing: true, steps: [newStep(0)] });
  },
  start: (clip) => {
    stopUpload();
    // The phone was still preparing it: what you wrote meanwhile stays.
    if (get().preparing) return set({ clip, preparing: false });
    stopReader();
    set({ ...blank, clip, steps: [newStep(0)] });
  },
  resume: (saved) => {
    stopUpload();
    stopReader();
    const { id, duration, hue, intro, steps } = saved;
    const { title, description, serves, access, recipe = '', leftover = [], toSplit } = saved;
    set({
      ...blank,
      savedId: id,
      clip: { uri: draftVideo(saved), duration, hue },
      ...{ intro, steps, title, description, serves, access, recipe, leftover },
      auto: toSplit ? 'waiting' : 'settled',
    });
    get().startUpload();
  },
  startUpload: () => {
    const uri = get().clip?.uri;
    if (!uri) return;
    stopUpload();
    const controller = new AbortController();
    const mine = (patch: Partial<Upload>) => {
      if (running?.controller !== controller) return;
      set((d) => ({
        upload: { ...(d.upload ?? { progress: 0, id: null, failed: false }), ...patch },
      }));
    };
    set({ upload: { progress: 0, id: null, failed: false } });
    const done = uploadVideo(
      uri,
      (progress) => {
        mine({ progress });
        handedOff.get(controller)?.(progress);
      },
      controller.signal,
    );
    running = { controller, done };
    done.then(
      (id) => mine({ id, progress: 1 }),
      (e: unknown) => {
        if (!controller.signal.aborted) logEvent('error', 'upload', errorText(e));
        mine({ failed: true });
      },
    );
  },
  setRecipe: (recipe) => set({ recipe, reading: null }),
  readRecipe: async () => {
    stopReader();
    const controller = new AbortController();
    reader = controller;
    // Whatever an earlier try left.
    const clear = (d: Draft) => ({ leftover: [], steps: placed(d.steps) });
    set((d) => ({ ...clear(d), reading: 'reading' }));
    let about = { title: '', description: '', serves: null as number | null };
    let end = 'failed' as 'done' | 'not-recipe' | 'failed';
    try {
      await readRecipe(
        get().recipe,
        (line) => {
          if (reader !== controller) return;
          if (line.type === 'recipe') about = line;
          else if (line.type === 'step')
            set((d) => ({
              steps: [
                ...d.steps,
                newStep(null, { text: line.text, ingredients: line.ingredients.map(meant) }),
              ],
            }));
          else if (line.type === 'leftover') set({ leftover: line.ingredients.map(meant) });
          else end = line.type;
        },
        controller.signal,
      );
    } catch (e) {
      if (!controller.signal.aborted) logEvent('error', 'recipe', errorText(e));
      end = 'failed';
    }
    if (reader !== controller) return; // stopped, or closed
    reader = null;
    // Cut short: half a recipe would look like all of it.
    if (end !== 'done') return set((d) => ({ ...clear(d), reading: end }));
    set((d) => {
      const says = about.description || about.title;
      return {
        reading: 'done',
        recipe: '',
        title: d.title || about.title,
        description: d.description || about.description,
        serves: about.serves ?? d.serves,
        // The intro's sentence says what the recipe is.
        steps: d.steps.map((s) => (s.start === 0 && !s.text ? { ...s, text: says } : s)),
      };
    });
  },
  stopReading: () => {
    stopReader();
    set((d) => ({ reading: null, leftover: [], steps: placed(d.steps) }));
  },
  skipRecipe: () => {
    stopReader();
    set((d) => ({ recipe: '', reading: null, leftover: [], steps: placed(d.steps) }));
  },
  settleSteps: () =>
    set((d) => ({ auto: 'settled', made: null, dropping: [], steps: [...d.steps, ...d.dropping] })),
  touch: (id) => set((d) => ({ steps: change(d.steps, id, { touched: true, says: undefined }) })),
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
  split: (t) => set((d) => settle({ ...d, steps: splitAt(d.steps, t, d.clip?.duration ?? 0) })),
  move: (id, t) => set((d) => ({ steps: moveCut(d.steps, id, t, d.clip?.duration ?? 0) })),
  merge: (from, into) =>
    set((d) => {
      const made = merge(d, from, into);
      return { ...made, ...settle(made) };
    }),
  describe: (id, text) => set((d) => ({ steps: change(d.steps, id, { text, touched: true }) })),
  listIngredients: (id, ingredients) =>
    set((d) => ({ steps: change(d.steps, id, { ingredients, touched: true }) })),
  setTiming: (id, timing) =>
    set((d) => ({ steps: change(d.steps, id, { timing: { timing, mine: true } }) })),
  setRead: (of, read) =>
    set((d) => {
      // Read in the video's order, as the chapters were.
      const byId = new Map(placed(d.steps).map((s, i) => [s.id, read[i] ?? null]));
      return {
        // Nothing found could be a failed read: try again next time.
        timingOf: read.some(Boolean) ? of : '',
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
  setIntro: (intro) => set((d) => ({ intro, ...settle({ ...d, intro }) })),
  set: (patch) => set(patch),
  reset: () => {
    stopUpload();
    stopReader();
    set(blank);
  },
}));

/** Whether there's anything to keep: a video just picked, with nothing done to it, isn't. */
const begun = (d: Draft) =>
  Boolean(d.savedId || d.recipe.trim() || d.title.trim() || d.description.trim()) ||
  d.steps.length > 1 ||
  !d.intro ||
  d.steps.some((s) => s.text.trim() || s.ingredients.length);

/**
 * Closing before publishing: stops the upload and keeps the recipe as a draft. Resolves with
 * whether there was anything to keep, and whether it was a draft before; the draft in progress is cleared once the screen has gone.
 */
export async function closeDraft(owner: string): Promise<{ kept: boolean; again: boolean }> {
  if (useDraft.getState().reading === 'reading') useDraft.getState().stopReading();
  // Cuts still on their way in come along.
  useDraft.setState((s) => ({ steps: [...s.steps, ...s.dropping], dropping: [] }));
  const d = useDraft.getState();
  const { clip, intro, steps, title, description, serves, access, recipe, leftover } = d;
  const again = Boolean(d.savedId);
  const split = d.auto === 'done' || d.auto === 'settled' || placed(steps).length > 1;
  stopUpload();
  // Not at once: the screen is still sliding away. Skipped if another recipe has begun.
  setTimeout(() => {
    if (useDraft.getState().clip === clip) useDraft.getState().reset();
  }, 500);
  if (!clip || !begun(d)) return { kept: false, again };
  await saveDraft({
    ...{ id: d.savedId, owner, uri: clip.uri, duration: clip.duration, hue: clip.hue },
    ...{
      intro,
      steps,
      title,
      description,
      serves,
      access,
      recipe,
      leftover,
      ...(!split && { toSplit: true }),
    },
  });
  return { kept: true, again };
}
