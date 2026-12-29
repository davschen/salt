import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { forgetEdits, logEvent, type Access, type Address, type Cue, type Seen } from '@/data';

import { stepsFrom, type KeyedByStart, type Step, type StepLine } from './steps';

/**
 * Recipes you started and closed before publishing, on this phone: the create feature saves and
 * opens them, Profile lists them. The video's file is kept in the app's documents (the cache it
 * came from can be cleared at any time).
 */
export type SavedDraft = {
  /** What Salt made of it, before you changed anything (salt's owner only: `edits.ts`). */
  first?: First;
  did?: Did[];
  /** The `savedAt` of what the server has of your changes. */
  sent?: number;
  id: string;
  /** Whose it is: only they see it. */
  owner: string;
  savedAt: number;
  duration: number;
  /** The video's file name in `FOLDER`. The folder's own address changes with app updates. None for sample clips. */
  file?: string;
  intro: boolean;
  steps: Step[];
  /** Ingredients of the recipe that no step uses yet. */
  leftover?: StepLine[];
  /** Where the video was going when it was closed: what's there needn't be sent again. */
  upload?: Address;
  /** Where the video is in the phone's library, to copy it again if the file goes missing. */
  library?: string;
  /** Salt was done, but "Got the recipe written down?" wasn't answered yet. */
  asking?: true;
  /** Closed before Salt had split the video. */
  toSplit?: true;
  /** The written recipe you had pasted or typed by then. */
  raw?: string;
  /** What Salt heard and saw in the video. */
  heard?: Cue[];
  looked?: Seen[];
  /** The moment of the video it's shown by. */
  coverAt?: number;
  /** Salt's picks for that, and whether you chose it yourself. */
  coverPicks?: number[];
  coverChosen?: boolean;
  coverMine?: boolean;
  title: string;
  description: string;
  serves: number;
  /** You, or the recipe you pasted, said how many. */
  served?: boolean;
  access: Access;
};

/** Salt's own version of a recipe, by the steps' ids. */
export type First = {
  title: string;
  description: string;
  intro: boolean;
  steps: Pick<Step, 'id' | 'start' | 'text' | 'ingredients' | 'timing'>[];
  leftover: StepLine[];
};
/** What you did to its steps, in order. */
export type Did =
  | { did: 'merge'; ids: string[] }
  | { did: 'split'; id: string; at: number }
  | { did: 'move'; id: string; to: number }
  | { did: 'undo' };

const FOLDER = `${FileSystem.documentDirectory ?? ''}drafts/`;
const erase = (file?: string) =>
  file
    ? FileSystem.deleteAsync(FOLDER + file, { idempotent: true }).catch(() => undefined)
    : undefined;

export const useDrafts = create<{ drafts: SavedDraft[] }>()(
  persist(() => ({ drafts: [] as SavedDraft[] }), {
    name: 'salt.drafts',
    storage: createJSONStorage(() => AsyncStorage),
    version: 1,
    // Before steps had ids, a draft kept its words by start time.
    migrate: (saved, version) => {
      if (version >= 1) return saved as { drafts: SavedDraft[] };
      const { drafts } = saved as { drafts: (Omit<SavedDraft, 'steps'> & KeyedByStart)[] };
      return {
        drafts: drafts.map(({ marks, text, ingredients, timing, ...draft }) => ({
          ...draft,
          steps: stepsFrom({ marks, text, ingredients, timing }),
        })),
      };
    },
    // On launch: files no draft needs any more (published, then the app was closed mid-upload).
    onRehydrateStorage: () => (state, error) => {
      if (state && !error) void sweep(state.drafts);
    },
  }),
);

/** A day: a file this new may be a recipe in the making, or one still uploading. */
const NEW = 86_400_000;

async function sweep(drafts: SavedDraft[]) {
  if (!FileSystem.documentDirectory) return;
  const files = await FileSystem.readDirectoryAsync(FOLDER).catch(() => [] as string[]);
  const kept = new Set(drafts.map((d) => d.file));
  // Its name says when it was made.
  const madeAt = (f: string) => Number(/\d{13}/.exec(f)?.[0] ?? 0);
  const gone = files.filter((f) => !kept.has(f) && Date.now() - madeAt(f) > NEW);
  const missing = drafts.filter((d) => d.file && !files.includes(d.file)).length;
  if (gone.length || missing)
    logEvent('info', 'drafts', `${gone.length} old videos cleared, ${missing} drafts without one`);
  await Promise.all(gone.map(erase));
}

const there = async (uri: string) =>
  (await FileSystem.getInfoAsync(uri).catch(() => null))?.exists ?? false;

/**
 * Puts a picked video where the phone won't clear it, before anything plays, reads or uploads it:
 * moved when the draft was closed, it went missing (2026-12-23). `copy`: the original stays.
 */
export async function keepVideo(uri: string, copy = false): Promise<string> {
  const extension = uri.split('?')[0].split('.').pop()?.toLowerCase() || 'mp4';
  const to = `${FOLDER}video-${Date.now()}.${extension}`;
  await FileSystem.makeDirectoryAsync(FOLDER, { intermediates: true });
  await (copy ? FileSystem.copyAsync : FileSystem.moveAsync)({ from: uri, to });
  if (!(await there(to))) throw new Error('The video wasn’t kept');
  return to;
}

/** Deletes a picked video no draft holds: closed with nothing to keep, or published and uploaded. */
export function dropVideo(uri?: string) {
  if (!uri?.startsWith(FOLDER)) return;
  const file = uri.slice(FOLDER.length);
  if (!useDrafts.getState().drafts.some((d) => d.file === file)) void erase(file);
}

/**
 * The draft with its video there: when the file is gone, `again` copies it from the library. Null
 * when it can't be had any more.
 */
export async function withVideo(
  draft: SavedDraft,
  again: (library: string) => Promise<string>,
): Promise<SavedDraft | null> {
  const uri = draftVideo(draft);
  if (!uri || (await there(uri))) return draft;
  logEvent('error', 'drafts', 'the video is missing', { library: Boolean(draft.library) });
  const copy = draft.library ? await again(draft.library).catch(() => null) : null;
  if (!copy) return null;
  const file = copy.slice(FOLDER.length);
  const found = { ...draft, file };
  useDrafts.setState((s) => ({ drafts: s.drafts.map((d) => (d.id === draft.id ? found : d)) }));
  return found;
}

/** Where a draft opens. */
export const draftScreen = (d: SavedDraft) => `/create/overview?draft=${d.id}` as const;

/** Where a draft's video is, to play or upload. */
export const draftVideo = (d: SavedDraft) => (d.file ? FOLDER + d.file : undefined);

/** Saves a draft (again, if `id` is one already). Its video is in `FOLDER` already (`keepVideo`). */
export async function saveDraft({
  uri,
  id = `draft-${Date.now()}`,
  ...rest
}: Omit<SavedDraft, 'id' | 'savedAt' | 'file'> & { id?: string; uri?: string }) {
  const kept = uri && !uri.startsWith(FOLDER) ? await keepVideo(uri) : uri;
  const file = kept?.slice(FOLDER.length);
  const draft: SavedDraft = { ...rest, id, file, savedAt: Date.now() };
  useDrafts.setState((s) => ({ drafts: [draft, ...s.drafts.filter((d) => d.id !== id)] }));
}

/** Published: off the list now, its video deleted by `done` once it has uploaded. */
export function publishDraft(id: string): { done: () => void } {
  const draft = useDrafts.getState().drafts.find((d) => d.id === id);
  useDrafts.setState((s) => ({ drafts: s.drafts.filter((d) => d.id !== id) }));
  return { done: () => void erase(draft?.file) };
}

export function deleteDraft(id: string) {
  if (useDrafts.getState().drafts.find((d) => d.id === id)?.sent) void forgetEdits(id);
  publishDraft(id).done();
}

/** Your account is gone, and what you hadn't published with it. */
export const deleteDraftsOf = (owner: string) =>
  useDrafts
    .getState()
    .drafts.filter((d) => d.owner === owner)
    .forEach((d) => deleteDraft(d.id));
