import { notifyManager, type InfiniteData } from '@tanstack/react-query';
import { create } from 'zustand';

import { queryClient } from './cache';
import { Full, Limited, Refused } from './limit';
import { errorText, logEvent } from './log';
import { goesOn, nudge } from './online';
import { holdMedia } from './ready';
import type { NewRecipe } from './recipes';
import { source } from './source';
import { FINE, type Line } from './trip';
import type { Creator, Page, Recipe } from './types';

/** A frame of the video still on the phone, for the blurred preview (an expo-image source). */
export type Preview = { uri: string };

export type PendingUpload = {
  /** The recipe as Home shows it before the server's list has it. */
  recipe: Recipe;
  /** 0 to 1, never going back. All of it counts: at 1 the post is there. */
  progress: number;
  /** It isn't going on: `line` says whether it will by itself (`stopped`), or can't (`full`). */
  failed: boolean;
  /** How sending its video goes. */
  line: Line;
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
    listen: (onLine: (line: Line) => void) => void;
  } | null;
  preview?: Preview;
  /** The recipe is saved and its video linked. */
  onSent?: (recipeId: string) => void;
  /** Its video plays from the server: the copy on the phone can go. */
  onLive?: (recipeId: string) => void;
};

/** The video's bytes are this much of the way; linking it, about 3 seconds, is the rest. */
const BYTES = 0.9;
/** Towards this while it's linked, ever slower: how long that takes isn't known. */
const NEARLY = 0.99;
const TICK = 200;
const PACE = 2500;

type Lists = InfiniteData<Page & { latest?: Recipe[]; total?: number }>;
/** Puts a recipe that's just been posted at the top of the lists that are open, without fetching them. */
function show(recipe: Recipe) {
  const { id, creator } = recipe;
  queryClient.setQueryData(['recipe', id], recipe);
  const first = (list: Recipe[]) => [recipe, ...list.filter((r) => r.id !== id)];
  for (const queryKey of [['home'], ['posted', creator.id]])
    queryClient.setQueryData<Lists>(queryKey, (data) => {
      if (!data?.pages.length) return data;
      const [top, ...rest] = data.pages;
      const isNew = !data.pages.some((p) => p.recipes.some((r) => r.id === id));
      const page = {
        ...{ ...top, recipes: first(top.recipes) },
        ...(top.latest && { latest: first(top.latest) }),
        ...(top.total !== undefined && { total: top.total + Number(isNew) }),
      };
      return { ...data, pages: [page, ...rest] };
    });
}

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
  let going = false;

  const patch = (change: Partial<PendingUpload>) =>
    usePendingUploads.setState((s) =>
      s.byRecipe[id] ? { byRecipe: { ...s.byRecipe, [id]: { ...s.byRecipe[id], ...change } } } : s,
    );
  /** What took how long since the tap on Publish, in ms; 0 for what was done by then. */
  const began = Date.now();
  const took: Record<string, number> = {};
  const note = (what: string) => void (took[what] ??= Date.now() - began);
  /** Never back, also when it's sent again. */
  const reach = (progress: number) => {
    const now = usePendingUploads.getState().byRecipe[id]?.progress ?? 0;
    if (progress > now) patch({ progress });
  };
  let creeping: ReturnType<typeof setInterval> | undefined;
  const stand = () => {
    clearInterval(creeping);
    creeping = undefined;
  };
  const sentSoFar = (fraction: number) => {
    reach(BYTES * fraction);
    if (fraction < 1 || creeping || !usePendingUploads.getState().byRecipe[id]) return;
    note('lastByte');
    const from = Date.now();
    creeping = setInterval(
      () => reach(NEARLY - (NEARLY - BYTES) * Math.exp((from - Date.now()) / PACE)),
      TICK,
    );
  };
  const onLine = (line: Line) => {
    patch({ line, failed: line.is === 'stopped' });
    if (line.total) sentSoFar(line.sent / line.total);
  };
  const watch = (sent?: Promise<string>) => {
    sendFailed = false;
    sent?.then(
      (done) => {
        uploadId = done;
        note('answered');
      },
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
    going = true;
    patch({ failed: false });
    if (uploadId) sentSoFar(1);
    try {
      if (!saved) {
        const recipe = await source.publishRecipe(input);
        saved = true;
        note('saved');
        rename(recipe);
      }
      if (upload) {
        if (sendFailed && !uploadId) {
          sending = source.uploadVideo(upload.uri, { onLine });
          watch(sending);
        }
        await source.attachVideo(id, uploadId ?? (await sending!));
      }
    } catch (e) {
      stand();
      logEvent('error', saved ? 'upload' : 'publish', `background: ${errorText(e)}`);
      going = false;
      patch({ failed: true, ...(e instanceof Full && { line: { ...FINE, is: 'full' } }) });
      // Only the connection: it goes on by itself. Saving is asked for by hand, or there could be two.
      if (saved && ![Refused, Full, Limited].some((kind) => e instanceof kind))
        void goesOn().then(() => {
          if (!going && usePendingUploads.getState().byRecipe[id]) void run();
        });
      return;
    }
    stand();
    note('linked');
    // We have all of it here: the finished recipe takes the post's place in one breath.
    const media = upload ? { ...input.media, poster: preview?.uri } : input.media;
    if (upload) holdMedia(id, media);
    const { recipe } = usePendingUploads.getState().byRecipe[id] ?? {};
    if (recipe) show({ ...recipe, media });
    // Screens hear about their lists a moment later, in this queue: the card leaves right behind.
    await new Promise<void>((gone) =>
      notifyManager.schedule(() => {
        usePendingUploads.setState((s) => {
          const { [id]: _, ...rest } = s.byRecipe;
          return { byRecipe: rest };
        });
        gone();
      }),
    );
    note('shown');
    logEvent('info', 'post', 'shown', took);
    onSent?.(id);
    void queryClient.invalidateQueries();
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
        progress: upload ? BYTES * upload.progress : BYTES,
        ...{ failed: false, line: FINE, preview },
        retry: () => {
          nudge();
          if (!going) void run();
        },
      },
    },
    jumpTo: id,
  }));
  if (upload) sentSoFar(upload.progress);
  upload?.listen(onLine);
  void run();
}
