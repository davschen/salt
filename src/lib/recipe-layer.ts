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
 * A page that opens over the player (its creator, subscribing, signing in) is an ordinary page of the
 * stack, which is under the layer. So first a copy of what the player shows goes on the stack
 * (`/recipe/[id]?parked=`), and the layer hides; when you're back at the copy, they change places again.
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
  /** Another page is on its way over it, over it, or just gone. */
  away: 'no' | 'going' | 'away' | 'back';
  /** How far it was dragged to the left when that page opened. */
  x: number;
};

export const useLayers = create<{ layers: Layer[] }>(() => ({ layers: [] }));

export const changeLayer = (n: number, next: Partial<Layer>) =>
  useLayers.setState(({ layers }) => ({
    layers: layers.map((l) => (l.n === n ? { ...l, ...next } : l)),
  }));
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
    ...{ n: ++last, page, recipe, player, spot, title, titled: false, shape },
    ...{ at: recipe.id, picture, from: picture, moved: false, state: 'growing', away: 'no', x: 0 },
  };
  useLayers.setState(({ layers }) => ({ layers: [...layers, layer] }));
}

/** Opens a page over whatever is on screen, the player in its layer too. */
export function go(router: Router, href: Href, x = 0) {
  const top = useLayers.getState().layers.at(-1);
  // Cook mode covers the whole phone by itself.
  if (top?.state === 'open' && top.away === 'no' && !String(href).startsWith('/cook/')) {
    changeLayer(top.n, { away: 'going', x });
    router.push(`/recipe/${top.at}?parked=${top.n}`);
  }
  router.push(href);
}
