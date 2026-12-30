import type { Href, useRouter } from 'expo-router';
import type { VideoPlayer } from 'expo-video';
import { useEffect, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Image, Keyboard, type View } from 'react-native';
import { create } from 'zustand';

import type { Recipe } from '@/data';

import type { Place, Spot } from './flight';
import { useNowPlaying } from './now-playing';
import type { ClipPlayback } from './use-clip';

type Router = Pick<ReturnType<typeof useRouter>, 'push'>;
type Box = ComponentRef<typeof View>;

/*
 * A recipe opened from its picture: the picture grows into the full-screen player and flies back,
 * as in the preview (`flight.ts`). The player is a layer at the root, over the stack and the tab bar
 * (`RecipeLayers`), so the page it came from is really there behind it, and a drag moves it at once.
 *
 * A creator's page opened from a video lies over it here too (`over-page.ts`).
 *
 * Any other page that opens over the player (subscribing, signing in) is an ordinary page of the stack, which is
 * under the layers. So first a copy of what's on top goes on the stack (`/recipe/[id]?parked=`), and the layers
 * hide; when you're back at the copy, they change places again.
 */
/** A recipe to open: all of it, or only what its picture needs while the rest loads. */
export type Opened = Recipe | { id: string; media: { poster?: string } };
export const isWhole = (recipe: Opened): recipe is Recipe => 'chapters' in recipe;

export type Layer = {
  n: number;
  /** The page it came from, and the recipe whose picture was tapped. */
  page: string;
  recipe: Opened;
  player: VideoPlayer | null;
  spot: Spot;
  /** The title by that picture, which flies too. */
  title: Title | null;
  /** The page's own title is hidden: it's the one that flies, or that turned into the player's. */
  titled: boolean;
  /** The video's width over its height. */
  shape: number;
  /** The recipe on screen now, its picture's name on that page, and whether you swiped to it. */
  at: string;
  picture: string;
  /** The name of the picture that was tapped. */
  from: string;
  moved: boolean;
  state: 'growing' | 'open' | 'leaving' | 'landed';
  away: Away;
};
/** Another page of the stack is on its way over it, over it, or just gone. */
export type Away = 'no' | 'going' | 'away' | 'back';

export const useLayers = create<{ layers: Layer[] }>(() => ({ layers: [] }));

export const changeLayer = (n: number, next: Partial<Layer>) =>
  useLayers.setState(({ layers }) => ({
    layers: layers.map((l) => (l.n === n ? { ...l, ...next } : l)),
  }));

/** A creator's page over a video, in one row with the layers: a higher `n` is on top. */
export type Over = { n: number; creatorId: string; state: 'coming' | 'there'; away: Away };
export const useOvers = create<{ pages: Over[] }>(() => ({ pages: [] }));
export const changeOver = (n: number, next: Partial<Over>) =>
  useOvers.setState(({ pages }) => ({
    pages: pages.map((o) => (o.n === n ? { ...o, ...next } : o)),
  }));
export const dropOver = (n: number) => {
  scrolled.delete(n);
  useOvers.setState(({ pages }) => ({ pages: pages.filter((o) => o.n !== n) }));
};
/** How far each of those pages is scrolled, for its copy on the stack. */
export const scrolled = new Map<number, number>();
/** Whether such a page covers all of what's at `n`. */
export const useCovered = (n: number) =>
  useOvers((s) => s.pages.some((o) => o.n > n && o.state === 'there'));

/** As it is at this moment, not as it was last drawn. */
export const layerNow = (n: number) => useLayers.getState().layers.find((l) => l.n === n);
export const dropLayer = (n: number) => {
  showing.delete(n);
  useLayers.setState(({ layers }) => ({ layers: layers.filter((l) => l.n !== n) }));
};

/** What each layer's player shows, for its copy on the stack. */
export type Showing = {
  recipe: Recipe;
  clip: ClipPlayback;
  full: boolean;
  /** It only waits, under another page. */
  held: boolean;
  /** Where its title is. */
  title: RefObject<Box | null>;
};
export const showing = new Map<number, Showing>();

/** The pictures on each page that open a recipe. */
type Picture = {
  view: RefObject<Box | null>;
  player?: RefObject<VideoPlayer | null>;
  /** Its corners: the upper ones and the lower. */
  r: number;
  low: number;
};
const pictures = new Map<string, Picture>();
const nameOf = (page: string, id: string) => `${page} ${id}`;

/**
 * For the view that draws a recipe's picture on a page. `id` is the recipe's, unless it can be there
 * more than once. `player`: the one playing in it.
 */
export function usePicture(
  page: string,
  id: string,
  r = 0,
  low = r,
  player?: RefObject<VideoPlayer | null>,
) {
  const view = useRef<Box>(null);
  useEffect(() => {
    const name = nameOf(page, id);
    const picture = { view, player, r, low };
    pictures.set(name, picture);
    return () => {
      if (pictures.get(name) === picture) pictures.delete(name);
    };
  }, [page, id, r, low, player]);
  return view;
}

/** The titles by those pictures, each as it's drawn there. */
type TitleBy = { view: RefObject<Box | null>; size: number; onVideo: boolean; words: ReactNode };
export type Title = Place & { w: number; onVideo: boolean; words: ReactNode };
const titles = new Map<string, TitleBy>();

/** For the view round a recipe's title on a page; the same page and id as its picture. */
export function useTitle(
  page: string,
  id: string,
  { size, onVideo, words }: Omit<TitleBy, 'view'>,
) {
  const view = useRef<Box>(null);
  useEffect(() => {
    const name = nameOf(page, id);
    const title = { view, size, onVideo, words };
    titles.set(name, title);
    return () => {
      if (titles.get(name) === title) titles.delete(name);
    };
  });
  return view;
}

/** Where a view is on the phone's screen now; null when it isn't drawn. */
const boxOf = (view: Box | null | undefined) =>
  new Promise<{ x: number; y: number; w: number; h: number } | null>((resolve) => {
    if (!view) return resolve(null);
    const late = setTimeout(() => resolve(null), 100);
    view.measureInWindow((x, y, w, h) => {
      clearTimeout(late);
      resolve(w && h ? { x, y, w, h } : null);
    });
  });

export async function titleOf(page: string, id: string): Promise<Title | null> {
  const title = titles.get(nameOf(page, id));
  const box = await boxOf(title?.view.current);
  if (!title || !box) return null;
  const { size, onVideo, words } = title;
  return { x: box.x, y: box.y, w: box.w, size, onVideo, words };
}
/** The player's own title. */
export const titleIn = (now: Showing | undefined) => boxOf(now?.title.current);

export const playerIn = (page: string, id: string) =>
  pictures.get(nameOf(page, id))?.player?.current ?? null;

/** Where a recipe's picture is on the phone's screen now; null when it isn't drawn. */
export async function spotOf(page: string, id: string): Promise<Spot | null> {
  const picture = pictures.get(nameOf(page, id));
  const box = await boxOf(picture?.view.current);
  if (!picture || !box) return null;
  const { r, low } = picture;
  const { x, y, w, h } = box;
  return { x: x + w / 2, y: y + h / 2, w, h, r, low };
}

/** A phone's own shape, until the video or its poster says otherwise. */
const PHONE = 9 / 16;
export const shapeOf = (recipe: Opened, player: VideoPlayer | null) =>
  new Promise<number>((resolve) => {
    const { width = 0, height = 0 } = player?.videoTrack?.size ?? {};
    if (width && height) return resolve(width / height);
    if (!recipe.media.poster) return resolve(PHONE);
    setTimeout(() => resolve(PHONE), 80);
    Image.getSize(
      recipe.media.poster,
      (w, h) => resolve(h ? w / h : PHONE),
      () => resolve(PHONE),
    );
  });

let last = 0;
export const nextNumber = () => ++last;
let opening = false;
/** Opens a recipe from its picture on this page, or as an ordinary page when there's none. */
export async function openRecipe(
  router: Router,
  page: string,
  recipe: Opened,
  picture = recipe.id,
) {
  if (opening) return;
  opening = true;
  // From Search's field.
  Keyboard.dismiss();
  const player = playerIn(page, picture);
  const [spot, title, shape] = await Promise.all([
    spotOf(page, picture),
    titleOf(page, picture),
    shapeOf(recipe, player),
  ]);
  opening = false;
  // Not a card's video from before.
  if (!player && useNowPlaying.getState().startAt?.player)
    useNowPlaying.setState({ startAt: null });
  if (!spot) return router.push(`/recipe/${recipe.id}`);
  const layer: Layer = {
    ...{ n: nextNumber(), page, recipe, player, spot, title, titled: false, shape },
    ...{ at: recipe.id, picture, from: picture, moved: false, state: 'growing', away: 'no' },
  };
  useLayers.setState(({ layers }) => ({ layers: [...layers, layer] }));
}

/** What went out of sight together, by the one on top. */
const together = new Map<number, number[]>();
export const setAway = (n: number, away: Away) => {
  const all = together.get(n) ?? [n];
  for (const each of all) {
    changeLayer(each, { away });
    changeOver(each, { away });
  }
};
/** Gone for good, all that went out of sight with it. */
export const dropTogether = (n: number) => {
  for (const each of together.get(n) ?? [n]) {
    dropLayer(each);
    dropOver(each);
  }
  together.delete(n);
};
/** Everything over the stack goes at once. */
export const dropAll = () => {
  useLayers.getState().layers.forEach((l) => dropLayer(l.n));
  useOvers.getState().pages.forEach((o) => dropOver(o.n));
};

/** Opens a page of the stack over whatever is on screen, the layers too. */
export function go(router: Router, href: Href) {
  const layers = useLayers.getState().layers.filter((l) => l.state === 'open' && l.away === 'no');
  const overs = useOvers.getState().pages.filter((o) => o.away === 'no');
  const all = [...layers, ...overs].map((each) => each.n);
  // Cook mode covers the whole phone by itself.
  if (all.length && !String(href).startsWith('/cook/')) {
    const n = Math.max(...all);
    const over = overs.find((o) => o.n === n);
    together.set(n, all);
    setAway(n, 'going');
    router.push(
      over
        ? `/recipe/${over.creatorId}?parked=${n}&page=1`
        : `/recipe/${layers.at(-1)?.at}?parked=${n}`,
    );
  }
  router.push(href);
}
