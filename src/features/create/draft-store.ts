import { create } from 'zustand';

import {
  discardUpload,
  errorText,
  logEvent,
  uploadVideo,
  type Access,
  type Preview,
  type Timing,
} from '@/data';

import { draftVideo, saveDraft, type SavedDraft } from '@/lib/drafts';
import { newStep, placed, splitAt, unsplitAt, type Step, type StepLine } from '@/lib/steps';
import type { Clip } from '@/lib/use-clip';

export type { Clip };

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
  /** The words the steps' timing was read from. */
  timingOf: string;
  title: string;
  description: string;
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
  /** Uploads the clip's file in the background, tracking progress in `upload`. */
  startUpload: () => void;
  split: (t: number) => void;
  unsplit: (index: number) => void;
  describe: (id: string, text: string) => void;
  listIngredients: (id: string, ingredients: StepLine[]) => void;
  /** Your own timing for a step; null: no timer. */
  setTiming: (id: string, timing: Timing | null) => void;
  setIntro: (intro: boolean) => void;
  set: (patch: Partial<Pick<Draft, 'title' | 'description' | 'serves' | 'access'>>) => void;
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
  timingOf: '',
  title: '',
  description: '',
  serves: 4,
  access: 'free',
};

const change = (steps: Step[], id: string, patch: Partial<Step>) =>
  steps.map((s) => (s.id === id ? { ...s, ...patch } : s));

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
    set({ ...blank, preparing: true, steps: [newStep(0)] });
  },
  start: (clip) => {
    stopUpload();
    set({ ...blank, clip, steps: [newStep(0)] });
  },
  resume: (saved) => {
    stopUpload();
    const { id, duration, hue, intro, steps } = saved;
    const { title, description, serves, access } = saved;
    set({
      ...blank,
      savedId: id,
      clip: { uri: draftVideo(saved), duration, hue },
      ...{ intro, steps, title, description, serves, access },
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
  split: (t) => set((d) => ({ steps: splitAt(d.steps, t, d.clip?.duration ?? 0) })),
  unsplit: (index) => set((d) => ({ steps: unsplitAt(d.steps, index) })),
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
  setIntro: (intro) => set({ intro }),
  set: (patch) => set(patch),
  reset: () => {
    stopUpload();
    set(blank);
  },
}));

/** Whether there's anything to keep: a video just picked, with nothing done to it, isn't. */
const begun = (d: Draft) =>
  Boolean(d.savedId || d.title.trim() || d.description.trim()) ||
  d.steps.length > 1 ||
  !d.intro ||
  d.steps.some((s) => s.text.trim() || s.ingredients.length);

/**
 * Closing before publishing: stops the upload and keeps the recipe as a draft. Resolves with
 * whether there was anything to keep; the draft in progress is cleared once the screen has gone.
 */
export async function closeDraft(owner: string): Promise<boolean> {
  const d = useDraft.getState();
  const { clip, intro, steps, title, description, serves, access } = d;
  stopUpload();
  // Not at once: the screen is still sliding away. Skipped if another recipe has begun.
  setTimeout(() => {
    if (useDraft.getState().clip === clip) useDraft.getState().reset();
  }, 500);
  if (!clip || !begun(d)) return false;
  await saveDraft({
    ...{ id: d.savedId, owner, uri: clip.uri, duration: clip.duration, hue: clip.hue },
    ...{ intro, steps, title, description, serves, access },
  });
  return true;
}
