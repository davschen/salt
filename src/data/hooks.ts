import type { Placing } from '../../supabase/functions/_shared/place';
import type { Halves } from '../../supabase/functions/_shared/rework';
import type { SplitLine, Video } from '../../supabase/functions/_shared/split-stream';
import type { RecipeLine } from '../../supabase/functions/_shared/read-recipe';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';

import { queryClient } from './cache';
import { Gone } from './limit';
import { useMe } from './me';
import type { TimingNotes } from './recipes';
import { usePendingPhotos } from './made';
import { source } from './source';
import type { Page, Recipe } from './types';

/** Lists carry whole recipes: put each in the cache, so opening one shows it at once. */
function seed(client: QueryClient, recipes: Recipe[]) {
  for (const r of recipes) client.setQueryData(['recipe', r.id], r);
  return recipes;
}

/** One page after another; `fetchNextPage` gets more while there's `hasNextPage`. */
const pages = {
  initialPageParam: null as string | null,
  getNextPageParam: (last: Page) => last.next,
};
const each = <P extends Page>(data: InfiniteData<P>) => data.pages.flatMap((p) => p.recipes);

/** Home: Salt's picks, and the latest a page at a time. */
export function useFeed() {
  const client = useQueryClient();
  return useInfiniteQuery({
    ...{ queryKey: ['home'], ...pages },
    queryFn: async ({ pageParam }) => {
      const feed = await source.getFeed(pageParam);
      seed(client, [...feed.picks, ...feed.latest]);
      return feed;
    },
    select: (data) => ({ picks: data.pages[0].picks, latest: each(data) }),
  });
}

export const useRecipe = (id: string) =>
  useQuery({
    queryKey: ['recipe', id],
    queryFn: () => source.getRecipe(id),
    enabled: Boolean(id),
  });

/** A still for each step (by chapter position), for cook mode's Overview. */
export const useStills = (id: string) =>
  useQuery({ queryKey: ['stills', id], queryFn: () => source.getStills(id) });

/**
 * Small pictures of the whole video in one image, for a still of any moment (`tiles`: from when, and
 * where in the image). Null while locked, and for sample data.
 */
export const useStoryboard = (id: string, enabled = true) =>
  useQuery({
    ...{ queryKey: ['storyboard', id], queryFn: () => source.getStoryboard(id), enabled },
    // Its link works for six hours.
    ...{ staleTime: 5 * 60 * 60_000, gcTime: 5 * 60 * 60_000 },
  });

export function useRecipes(ids: string[]) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ['recipes', ids],
    queryFn: async () => seed(client, await source.getRecipes(ids)),
    // When the list grows (a recipe added to the calendar), keep showing the rest meanwhile.
    placeholderData: keepPreviousData,
  });
}

/** Loads a creator's page ahead of time (when their video is on screen, say). */
export function usePrefetchCreator() {
  const client = useQueryClient();
  return (id: string) => {
    void client.prefetchQuery({ queryKey: ['creator', id], queryFn: () => source.getCreator(id) });
    void client.prefetchInfiniteQuery({
      ...{ queryKey: ['posted', id], ...pages },
      queryFn: ({ pageParam }) => source.getCreatorRecipes(id, pageParam),
    });
  };
}

/** Your own subscribers (creators only; loads when `enabled`). */
export const useSubscribers = (enabled = true) =>
  useQuery({ queryKey: ['subscribers'], queryFn: () => source.getSubscribers(), enabled });

/**
 * Everyone with something to watch, for Search before you type: who you don't follow yet first. Someone you
 * follow from this list stays where they are until you come back.
 */
export function useCreatorsToFollow() {
  const [already] = useState(() => useMe.getState().following);
  return useQuery({
    queryKey: ['toFollow'],
    queryFn: () => source.getCreatorsToFollow(),
    select: (list) => {
      const known = (c: (typeof list)[number]) => already.includes(c.creator.id);
      return [...list.filter((c) => !known(c)), ...list.filter(known)];
    },
  });
}

/** This month's new subscribers of yours: the recipes that brought them, and how many cancelled. */
export function useGrowth(enabled = true) {
  const now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  return useQuery({
    queryKey: ['growth', since],
    queryFn: () => source.getGrowth(since),
    enabled,
  });
}

export const useCreator = (id: string) =>
  useQuery({
    queryKey: ['creator', id],
    queryFn: () => source.getCreator(id),
    enabled: Boolean(id),
  });

/** A creator's recipes, a page at a time; `total` counts them all. */
export function useCreatorRecipes(creatorId: string) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...{ queryKey: ['posted', creatorId], ...pages, enabled: Boolean(creatorId) },
    queryFn: async ({ pageParam }) => {
      const some = await source.getCreatorRecipes(creatorId, pageParam);
      seed(client, some.recipes);
      return some;
    },
    select: (data) => ({ recipes: each(data), total: data.pages[0].total }),
  });
  return { ...query, data: query.data?.recipes, total: query.data?.total ?? 0 };
}

/**
 * What matches, a page of recipes at a time; people come with the first. Until the answer to other words is in,
 * the last one stays: `words` says which it's for.
 */
export const useSearch = (query: string) =>
  useInfiniteQuery({
    ...{ queryKey: ['search', query.trim()], ...pages },
    queryFn: async ({ pageParam }) => ({
      ...(await source.search(query, pageParam)),
      words: query.trim(),
    }),
    select: (data) => {
      const { creators, words } = data.pages[0];
      return { recipes: each(data), creators, words };
    },
    enabled: query.trim() !== '',
    placeholderData: keepPreviousData,
  });

export const useCooks = (recipeId: string | null) =>
  useQuery({
    queryKey: ['cooks', recipeId],
    queryFn: () => source.getCooks(recipeId as string),
    enabled: recipeId !== null,
  });

/** What people made with a recipe: yours first, also one still on its way up (`postCook`). */
export function useMade(recipeId: string) {
  const sending = usePendingPhotos((s) => s.photos);
  const query = useInfiniteQuery({
    ...{ queryKey: ['made', recipeId], ...{ initialPageParam: null as string | null } },
    queryFn: ({ pageParam }) => source.getMade(recipeId, pageParam),
    getNextPageParam: (last) => last.next,
    enabled: Boolean(recipeId),
  });
  const mine = sending.filter((p) => p.recipeId === recipeId).map((p) => p.made);
  const made = query.data?.pages.flatMap((p) => p.made) ?? [];
  const data = [...mine, ...made.filter((m) => !mine.some((p) => p.id === m.id))];
  return { ...query, data };
}

export const useComments = (recipeId: string) =>
  useQuery({
    queryKey: ['comments', recipeId],
    queryFn: () => source.getComments(recipeId),
    enabled: Boolean(recipeId),
  });

/**
 * A comment as it is now, for a notification about it. Null: it's gone, or its recipe is. Throws when there's
 * no connection.
 */
export function useFindComment() {
  const client = useQueryClient();
  return async (recipeId: string, commentId: string) => {
    const [comments, there] = await Promise.all([
      client.fetchQuery({
        ...{ queryKey: ['comments', recipeId], staleTime: 0 },
        queryFn: () => source.getComments(recipeId),
      }),
      client
        .fetchQuery({ queryKey: ['recipe', recipeId], queryFn: () => source.getRecipe(recipeId) })
        .then(() => true)
        .catch((e: unknown) => {
          if (e instanceof Gone) return false;
          throw e;
        }),
    ]);
    return (there && comments.find((c) => c.id === commentId)) || null;
  };
}

/**
 * Writes refresh every cached read, which keeps counts honest. It's done once it's saved: the refresh goes on by itself,
 * or its message would wait for everything on the phone to load again.
 */
function useWrite<T, R>(fn: (input: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => void client.invalidateQueries() });
}

export const useAddComment = () => useWrite(source.addComment);
export const useDeleteComment = () => useWrite(source.deleteComment);
/** Takes a photo of what someone made away: yours, or one on your own recipe. */
export const useRemovePhoto = () => useWrite(source.removePhoto);
/** Saves everything about a posted recipe of yours; see remote.ts. */
export const useSaveRecipe = () => useWrite(source.saveRecipe);
export const useSendReport = () => useMutation({ mutationFn: source.sendReport });
/** What's reported, for salt's owner only (`useMe`'s `owner`). */
export const useReports = (enabled = true) =>
  useQuery({ queryKey: ['reports'], queryFn: () => source.getReports(), enabled });
/** What was taken down, for salt's owner only. */
export const useTakenDown = (enabled = true) =>
  useQuery({ queryKey: ['taken-down'], queryFn: () => source.getTakenDown(), enabled });

/** What's happened to do with you, newest first, a page at a time. */
export const useNews = () =>
  useInfiniteQuery({
    queryKey: ['news'],
    queryFn: ({ pageParam }) => source.getNews(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    select: (data) => data.pages.flatMap((p) => p.news),
  });
/** Whether there's any you haven't seen: the dot on the bell. */
export const useHasNews = () => {
  const signedIn = useMe((m) => m.signedIn);
  const { data } = useQuery({
    ...{ queryKey: ['has-news'], queryFn: () => source.hasNews(), enabled: signedIn },
  });
  return signedIn && Boolean(data);
};
/** You've opened the list: the dot goes. What's new in it stays marked until it loads again. */
export async function markNewsSeen() {
  queryClient.setQueryData(['has-news'], false);
  await source.markNewsSeen();
}
/** This phone's Expo push token, once they've said yes to notifications. */
/** For Stripe's sign-up inside the app; null: open Stripe's own page (`setUpPayouts`). */
export const payoutSession = (manage = false) => source.payoutSession(manage);
export const savePushToken = (token: string) => source.savePushToken(token);
/** Keep it, take it down, or undo either; or bring back what was taken down. */
export const useSettleReport = () => useWrite(source.settleReport);
/** Deleting hides the recipe from every cached list at once; a failure brings it back. */
export function useDeleteRecipe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: source.deleteRecipe,
    onMutate: async (id: string) => {
      await client.cancelQueries();
      const before = client.getQueriesData<unknown>({});
      const drop = (list: Recipe[]) => list.filter((r) => r.id !== id);
      type Pages = InfiniteData<Page & { picks?: Recipe[] }>;
      const without = (p: Pages['pages'][number]) => ({
        ...{ ...p, recipes: drop(p.recipes) },
        ...(p.picks && { picks: drop(p.picks) }),
      });
      for (const key of ['home', 'posted', 'search'])
        client.setQueriesData<Pages>(
          { queryKey: [key] },
          (data) => data && { ...data, pages: data.pages.map(without) },
        );
      client.setQueriesData<Recipe[]>({ queryKey: ['recipes'] }, (list) => list && drop(list));
      return { before };
    },
    onError: (_e, _id, context) => {
      for (const [key, data] of context?.before ?? []) client.setQueryData(key, data);
    },
    onSettled: () => void client.invalidateQueries(),
  });
}

/** Uploads a picked video in the background; see `uploadVideo` in remote.ts. */
export const uploadVideo = source.uploadVideo;
/** Deletes an upload that won't be published. */
export const discardUpload = (id: string) => source.discardUpload(id);
/** Pictures of your own posted recipe's video; null for sample ones. */
export const getStoryboard = (recipeId: string) => source.getStoryboard(recipeId);
/** Reads a pasted recipe; its title, steps and ingredients come one line at a time. */
export const readRecipe = (text: string, onLine: (line: RecipeLine) => void, signal: AbortSignal) =>
  source.readRecipe(text, onLine, signal);
/** Splits a new recipe's video into steps; see `splitVideo` in remote.ts. */
export const splitVideo = (video: Video, onLine: (line: SplitLine) => void, signal: AbortSignal) =>
  source.splitVideo(video, onLine, signal);
/** Writes a step again after a merge or a split; see remote.ts. */
export const mergeWords = (texts: [string, string]) => source.mergeWords(texts);
export const splitWords = (step: Halves) => source.splitWords(step);
/** Puts a pasted recipe's ingredients on the steps; see remote.ts. */
export const placeIngredients = (placing: Placing) => source.placeIngredients(placing);
/** What a part of a video shows; see remote.ts. */
export const lookAt = (frames: { time: number; jpeg: string }[]) => source.lookAt(frames);
export const hearSound = (sound: Uint8Array<ArrayBuffer>) => source.hearSound(sound);
/** Each step's timing, from its words, your recipe, what's said and seen; nulls when nobody says. */
export const pickCover = (pictures: string[]) => source.pickCover(pictures);
export const getCovers = (recipeId: string) => source.getCovers(recipeId);
export const readTiming = (title: string, texts: string[], notes: TimingNotes) =>
  source.readTiming(title, texts, notes);
