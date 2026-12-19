import { create } from 'zustand';

import { queryClient } from './cache';
import { errorText, logEvent } from './log';
import { source } from './source';

export type PendingUpload = { progress: number; failed: boolean };

type Entry = PendingUpload & { uri: string };

/**
 * Recipes published before their video finished uploading: the upload carries on here, and
 * the recipe shows (to its creator only) as a small, faded post with its progress until the
 * video is linked. Lives for this run of the app.
 */
export const usePendingUploads = create<{ byRecipe: Record<string, Entry> }>(() => ({
  byRecipe: {},
}));

const put = (id: string, patch: Partial<Entry>) =>
  usePendingUploads.setState((s) => {
    const was = s.byRecipe[id];
    if (!was && !patch.uri) return s;
    const base: Entry = was ?? { progress: 0, failed: false, uri: '' };
    return { byRecipe: { ...s.byRecipe, [id]: { ...base, ...patch } } };
  });
const drop = (id: string) =>
  usePendingUploads.setState((s) => {
    const { [id]: _, ...rest } = s.byRecipe;
    return { byRecipe: rest };
  });

/** This recipe's upload, while it runs (or after it failed); undefined once linked. */
export const usePendingUpload = (recipeId: string): PendingUpload | undefined =>
  usePendingUploads((s) => s.byRecipe[recipeId]);

/**
 * Takes over an upload that's still running when its recipe was published: tracks its
 * progress, links the video when it lands, then refreshes everything that shows the recipe.
 * `listen` receives the progress callback for the running upload.
 */
export function finishUpload(
  recipeId: string,
  uri: string,
  done: Promise<string>,
  listen: (onProgress: (fraction: number) => void) => void,
) {
  put(recipeId, { uri, progress: 0, failed: false });
  listen((progress) => put(recipeId, { progress }));
  void link(recipeId, done);
}

/** Tries a failed upload again from the same file. */
export function retryUpload(recipeId: string) {
  const entry = usePendingUploads.getState().byRecipe[recipeId];
  if (!entry) return;
  put(recipeId, { progress: 0, failed: false });
  void link(
    recipeId,
    source.uploadVideo(entry.uri, (progress) => put(recipeId, { progress })),
  );
}

async function link(recipeId: string, done: Promise<string>) {
  try {
    await source.attachVideo(recipeId, await done);
    drop(recipeId);
    await queryClient.invalidateQueries();
  } catch (e) {
    logEvent('error', 'upload', `background upload failed: ${errorText(e)}`);
    put(recipeId, { failed: true });
  }
}
