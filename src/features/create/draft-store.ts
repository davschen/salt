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

import { addMark, chapterKey, removeMark } from '@/lib/chapters';

import { draftVideo, saveDraft, type SavedDraft } from '@/lib/drafts';
import type { Clip } from '@/lib/use-clip';

import type { Line } from './ingredient-list';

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
  marks: number[];
  /** Chapter descriptions keyed by chapter start (chapterKey). */
  text: Record<string, string>;
  /** Each step's ingredients, keyed the same way. */
  ingredients: Record<string, Line[]>;
  /** Each step's timing, keyed the same way: read from the words, or `mine` once you've changed it. */
  timing: Record<string, StepTiming>;
  /** The words `timing` was read from. */
  timingOf: string;
  title: string;
  description: string;
  serves: number;
  access: Access;
  /** Sample only: payouts are set up in the backend later. */
};

type StepTiming = { timing: Timing | null; mine?: true };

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
  describe: (start: number, value: string) => void;
  listIngredients: (start: number, lines: Line[]) => void;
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
  marks: [0],
  text: {},
  ingredients: {},
  timing: {},
  timingOf: '',
  title: '',
  description: '',
  serves: 4,
  access: 'free',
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
    set({ ...blank, preparing: true });
  },
  start: (clip) => {
    stopUpload();
    set({ ...blank, clip });
  },
  resume: (saved) => {
    stopUpload();
    const { id, duration, hue, intro, marks, text, ingredients, timing = {} } = saved;
    const { title, description, serves, access } = saved;
    set({
      ...blank,
      savedId: id,
      clip: { uri: draftVideo(saved), duration, hue },
      ...{ intro, marks, text, ingredients, timing, title, description, serves, access },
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
  split: (t) => set((d) => ({ marks: addMark(d.marks, t, d.clip?.duration ?? 0) })),
  unsplit: (index) => set((d) => ({ marks: removeMark(d.marks, index) })),
  describe: (start, value) => set((d) => ({ text: { ...d.text, [chapterKey(start)]: value } })),
  listIngredients: (start, lines) =>
    set((d) => ({ ingredients: { ...d.ingredients, [chapterKey(start)]: lines } })),
  setRead: (of, read) =>
    set((d) => ({
      // Nothing found could be a failed read: try again next time.
      timingOf: read.some(Boolean) ? of : '',
      timing: Object.fromEntries(
        read.map((t, i): [string, StepTiming] => {
          const key = chapterKey(d.marks[i] ?? 0);
          const was = d.timing[key];
          // Steps may have moved since you changed this one: what it needs comes from the new read.
          return [
            key,
            was?.mine
              ? {
                  mine: true,
                  timing: was.timing && { ...was.timing, needs: t?.needs ?? was.timing.needs },
                }
              : { timing: t },
          ];
        }),
      ),
    })),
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
  d.marks.length > 1 ||
  !d.intro ||
  Object.values(d.text).some((t) => t.trim()) ||
  Object.values(d.ingredients).some((lines) => lines.length);

/**
 * Closing before publishing: stops the upload and keeps the recipe as a draft. Resolves with
 * whether there was anything to keep; the draft in progress is cleared once the screen has gone.
 */
export async function closeDraft(owner: string): Promise<boolean> {
  const d = useDraft.getState();
  const { clip, intro, marks, text, ingredients, timing, title, description, serves, access } = d;
  stopUpload();
  // Not at once: the screen is still sliding away. Skipped if another recipe has begun.
  setTimeout(() => {
    if (useDraft.getState().clip === clip) useDraft.getState().reset();
  }, 500);
  if (!clip || !begun(d)) return false;
  await saveDraft({
    ...{ id: d.savedId, owner, uri: clip.uri, duration: clip.duration, hue: clip.hue },
    ...{ intro, marks, text, ingredients, timing, title, description, serves, access },
  });
  return true;
}
