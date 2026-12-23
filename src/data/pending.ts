import { create } from 'zustand';

import { queryClient } from './cache';
import { errorText, logEvent } from './log';
import { holdMedia } from './ready';
import type { NewRecipe } from './recipes';
import { source } from './source';
import type { Creator, Recipe } from './types';

/** A frame of the video still on the phone, for the blurred preview (an expo-image source). */
export type Preview = { uri: string };

export type PendingUpload = {
  /** The recipe as Home shows it before the server's list has it. */
  recipe: Recipe;
  progress: number;
  failed: boolean;
  preview?: Preview;
  retry: () => void;
};

/**
 * Recipes on their way out: from the tap on Publish until the recipe is saved and its video
 * linked, all in the background (until that can play, see `ready.ts`). Each shows (to its creator only) as an uploading post, keyed by
 * recipe id. Before the server has saved it that's a temporary one. `jumpTo` is the post Home
 * should scroll to. Lives for this run of the app.
 */
export const usePendingUploads = create<{
  byRecipe: Record<string, PendingUpload>;
  jumpTo: string | null;
}>(() => ({ byRecipe: {}, jumpTo: null }));

/** This recipe's upload, while it runs (or after it failed); undefined once it's live. */
export const usePendingUpload = (recipeId: string): PendingUpload | undefined =>
  usePendingUploads((s) => s.byRecipe[recipeId]);

/** Home has scrolled to the new post (or you scrolled yourself). */
export const jumped = () => usePendingUploads.setState({ jumpTo: null });

export type Post = {
  input: NewRecipe;
  creator: Creator;
  /** The video's upload, already running since it was picked. None for sample clips. */
  upload?: {
    uri: string;
    progress: number;
    done: Promise<string>;
    listen: (onProgress: (fraction: number) => void) => void;
  } | null;
  preview?: Preview;
  /** The recipe is saved and its video linked. */
  onSent?: (recipeId: string) => void;
  /** Its video plays from the server: the copy on the phone can go. */
  onLive?: (recipeId: string) => void;
};

/**
 * Publishes in the background: the post appears at once, then the recipe is saved, the upload
 * finishes and the video is linked. If a step fails, Try again carries on from that step.
 */
export function publishPost({ input, creator, upload, preview, onSent, onLive }: Post) {
  let id = `posting-${Date.now()}`;
  let saved = false;
  let uploadId: string | undefined;
  let sending = upload?.done;
  let sendFailed = false;

  const patch = (change: Partial<PendingUpload>) =>
    usePendingUploads.setState((s) =>
      s.byRecipe[id] ? { byRecipe: { ...s.byRecipe, [id]: { ...s.byRecipe[id], ...change } } } : s,
    );
  const watch = (sent?: Promise<string>) => {
    sendFailed = false;
    sent?.then(
      (done) => (uploadId = done),
      () => (sendFailed = true),
    );
  };
  /** Saved: the post goes on under the recipe's real id. */
  const rename = (recipe: Recipe) =>
    usePendingUploads.setState((s) => {
      const { [id]: post, ...rest } = s.byRecipe;
      const jumpTo = s.jumpTo === id ? recipe.id : s.jumpTo;
      id = recipe.id;
      return { byRecipe: { ...rest, [id]: { ...post, recipe } }, jumpTo };
    });

  const run = async () => {
    patch({ failed: false });
    try {
      if (!saved) {
        const recipe = await source.publishRecipe(input);
        saved = true;
        rename(recipe);
      }
      if (upload) {
        if (sendFailed && !uploadId) {
          patch({ progress: 0 });
          sending = source.uploadVideo(upload.uri, (progress) => patch({ progress }));
          watch(sending);
        }
        await source.attachVideo(id, uploadId ?? (await sending!));
      }
    } catch (e) {
      logEvent('error', saved ? 'upload' : 'publish', `background: ${errorText(e)}`);
      patch({ failed: true });
      return;
    }
    onSent?.(id);
    if (upload) holdMedia(id, { ...input.media, poster: preview?.uri });
    // The lists first, so the finished recipe takes the post's place without a gap.
    await queryClient.invalidateQueries();
    usePendingUploads.setState((s) => {
      const { [id]: _, ...rest } = s.byRecipe;
      return { byRecipe: rest };
    });
    if (await source.videoReady(id)) onLive?.(id);
  };

  watch(sending);
  usePendingUploads.setState((s) => ({
    byRecipe: {
      ...s.byRecipe,
      [id]: {
        recipe: {
          ...input,
          id,
          creator,
          pick: false,
          postedAt: new Date().toISOString(),
          likes: 0,
          onCalendars: 0,
          cookCount: 0,
        },
        progress: upload ? upload.progress : 1,
        failed: false,
        preview,
        retry: () => void run(),
      },
    },
    jumpTo: id,
  }));
  upload?.listen((progress) => patch({ progress }));
  void run();
}
