import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { errorText, logEvent, type Access } from '@/data';

import { stepsFrom, type KeyedByStart, type Step, type StepLine } from './steps';

/**
 * Recipes you started and closed before publishing, on this phone: the create feature saves and
 * opens them, Profile lists them. The video's file is kept in the app's documents (the cache it
 * came from can be cleared at any time).
 */
export type SavedDraft = {
  id: string;
  /** Whose it is: only they see it. */
  owner: string;
  savedAt: number;
  duration: number;
  hue: number;
  /** The video's file name in `FOLDER`. The folder's own address changes with app updates. None for sample clips. */
  file?: string;
  intro: boolean;
  steps: Step[];
  /** Ingredients of the recipe that no step uses yet. */
  leftover?: StepLine[];
  /** What was typed in the recipe box, while it hasn't been made into steps. */
  recipe?: string;
  /** Closed before Salt had split the video. */
  toSplit?: true;
  title: string;
  description: string;
  serves: number;
  access: Access;
};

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

async function sweep(drafts: SavedDraft[]) {
  if (!FileSystem.documentDirectory) return;
  const files = await FileSystem.readDirectoryAsync(FOLDER).catch(() => [] as string[]);
  const kept = new Set(drafts.map((d) => d.file));
  await Promise.all(files.filter((f) => !kept.has(f)).map(erase));
}

/** The screen a draft was closed on: still writing the recipe, or on to its steps. */
export const draftScreen = (d: SavedDraft) =>
  `/create/${d.recipe?.trim() ? 'recipe' : 'chapters'}?draft=${d.id}` as const;

/** Where a draft's video is, to play or upload. */
export const draftVideo = (d: SavedDraft) => (d.file ? FOLDER + d.file : undefined);

/** Saves a draft (again, if `id` is one already), moving its video somewhere safe. */
export async function saveDraft({
  uri,
  id = `draft-${Date.now()}`,
  ...rest
}: Omit<SavedDraft, 'id' | 'savedAt' | 'file'> & { id?: string; uri?: string }) {
  let file: string | undefined;
  if (uri?.startsWith(FOLDER)) file = uri.slice(FOLDER.length);
  else if (uri) {
    file = `${id}.${uri.split('?')[0].split('.').pop()?.toLowerCase() || 'mp4'}`;
    try {
      await FileSystem.makeDirectoryAsync(FOLDER, { intermediates: true });
      await FileSystem.moveAsync({ from: uri, to: FOLDER + file });
    } catch (e) {
      logEvent('error', 'drafts', `saving the video: ${errorText(e)}`);
      throw e;
    }
  }
  const draft: SavedDraft = { ...rest, id, file, savedAt: Date.now() };
  useDrafts.setState((s) => ({ drafts: [draft, ...s.drafts.filter((d) => d.id !== id)] }));
}

/** Published: off the list now, its video deleted by `done` once it has uploaded. */
export function publishDraft(id: string): { done: () => void } {
  const draft = useDrafts.getState().drafts.find((d) => d.id === id);
  useDrafts.setState((s) => ({ drafts: s.drafts.filter((d) => d.id !== id) }));
  return { done: () => void erase(draft?.file) };
}

export const deleteDraft = (id: string) => publishDraft(id).done();

/** Your account is gone, and what you hadn't published with it. */
export const deleteDraftsOf = (owner: string) =>
  useDrafts
    .getState()
    .drafts.filter((d) => d.owner === owner)
    .forEach((d) => deleteDraft(d.id));
