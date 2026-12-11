import { SAMPLE_COOKS, SAMPLE_RECIPES } from './sample';
import type { Access, Cook, Feed, Media, Recipe } from './types';

/** Stand-in for network latency so loading states get exercised. */
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

/** Home feed: Salt picks first, then everything else newest first. */
export async function getFeed(): Promise<Feed> {
  await delay();
  const byNewest = [...SAMPLE_RECIPES].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  return { picks: byNewest.filter((r) => r.pick), latest: byNewest.filter((r) => !r.pick) };
}

/** Everyone who cooked a recipe: people who posted a photo first, newest first within each. */
export async function getCooks(recipeId: string): Promise<Cook[]> {
  await delay();
  return sortCooks(SAMPLE_COOKS[recipeId] ?? []);
}

export function sortCooks(cooks: Cook[]): Cook[] {
  return [...cooks].sort(
    (a, b) => Number(b.photo) - Number(a.photo) || b.cookedAt.localeCompare(a.cookedAt),
  );
}

/** The signed-in creator, until auth exists. */
export const ME = { id: 'c-you', name: 'You' };

export type NewRecipe = { title: string; access: Access; media: Media };

/** Sample only: adds the recipe to the sample list as the signed-in creator ("You"). */
export async function publishRecipe(input: NewRecipe): Promise<Recipe> {
  await delay();
  const recipe: Recipe = {
    id: `r-${Date.now()}`,
    title: input.title.trim(),
    creator: ME,
    access: input.access,
    pick: false,
    postedAt: new Date().toISOString(),
    likes: 0,
    cookCount: 0,
    media: input.media,
  };
  SAMPLE_RECIPES.unshift(recipe);
  SAMPLE_COOKS[recipe.id] = [];
  return recipe;
}
