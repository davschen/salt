import { create } from 'zustand';

import { errorText, logEvent, uploadVideo, type Access } from '@/data';

import { addMark, chapterKey, removeMark } from '@/lib/chapters';

import type { Clip } from '@/lib/use-clip';

export type { Clip };

/** The picked video's trip to the server, which runs while you work on chapters and details. */
export type Upload = { progress: number; id: string | null; failed: boolean };

type Draft = {
  clip: Clip | null;
  /** The picker is open or the phone is still preparing the picked video. */
  preparing: boolean;
  upload: Upload | null;
  intro: boolean;
  marks: number[];
  /** Chapter descriptions keyed by chapter start (chapterKey). */
  text: Record<string, string>;
  /** Each step's ingredients as typed, one per line, keyed the same way. */
  ingredients: Record<string, string>;
  title: string;
  description: string;
  serves: number;
  access: Access;
  /** Sample only: payouts are set up in the backend later. */
};

type Actions = {
  /** Opens the chapters screen before the video is ready: it shows a skeleton until `start`. */
  prepare: () => void;
  start: (clip: Clip) => void;
  /** Uploads the clip's file in the background, tracking progress in `upload`. */
  startUpload: () => void;
  split: (t: number) => void;
  unsplit: (index: number) => void;
  describe: (start: number, value: string) => void;
  listIngredients: (start: number, value: string) => void;
  setIntro: (intro: boolean) => void;
  set: (patch: Partial<Pick<Draft, 'title' | 'description' | 'serves' | 'access'>>) => void;
  reset: () => void;
};

const blank: Draft = {
  clip: null,
  preparing: false,
  upload: null,
  intro: true,
  marks: [0],
  text: {},
  ingredients: {},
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
  running = null;
};

/**
 * Resolves with the upload id once the video is on the server; starts the upload again if it
 * failed. Null when the clip has no file (sample clips).
 */
export async function uploaded(): Promise<string | null> {
  const d = useDraft.getState();
  if (!d.clip?.uri) return null;
  if (d.upload?.id) return d.upload.id;
  if (!running || d.upload?.failed) d.startUpload();
  return running!.done;
}

/**
 * Publishing before the upload finishes: lets the running upload carry on after the draft is
 * cleared (starting it if it isn't running). Returns the file and the upload's promise, and a
 * way to listen to its progress; null when there's nothing to upload (sample clips).
 */
export function handOffUpload(): {
  uri: string;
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
  return { uri, done: r.done, listen: (fn) => handedOff.set(r.controller, fn) };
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
  listIngredients: (start, value) =>
    set((d) => ({ ingredients: { ...d.ingredients, [chapterKey(start)]: value } })),
  setIntro: (intro) => set({ intro }),
  set: (patch) => set(patch),
  reset: () => {
    stopUpload();
    set(blank);
  },
}));
