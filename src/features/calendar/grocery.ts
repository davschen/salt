import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { addDays, dayOf, type Recipe } from '@/data';

import { unitLabel } from '@/lib/ingredients';

import type { Planned } from '@/lib/planned';

export type Window = 'today' | 'three' | 'week';
/** Days each "Shopping for" choice covers, from today. "This week" is the next 7 days. */
export const WINDOW_DAYS: Record<Window, number> = { today: 1, three: 3, week: 7 };

/** One line of the list: an ingredient, its total (null: no amount), and the recipes it's for. */
export type Item = {
  key: string;
  name: string;
  qty: number | null;
  unit: string;
  recipes: Recipe[];
};

/**
 * What to buy for what you'll cook from `from` over `days` days (Anytime and locked entries left
 * out): each ingredient on the day it goes in, which for a slow dough is days before the meal. The same ingredient in the same unit adds up into one line, whichever recipes it's for;
 * anything else stays its own line under its recipe. Lines keep the order they first appear.
 */
export function groceries(planned: Planned[], from: string, days: number): Item[] {
  const until = addDays(from, days);
  const items = new Map<string, Item>();
  for (const e of planned) {
    if (!e.day || e.locked) continue;
    const needed = e.recipe.chapters.flatMap((c, i) => {
      const day = dayNeeded(e, i);
      return day >= from && day < until ? c.ingredients : [];
    });
    for (const ing of needed) {
      const name = ing.name.trim();
      if (!name) continue;
      const key = `${name.toLowerCase()}|${unitLabel(ing.unit, 1)}|${ing.qty === null ? '-' : '#'}`;
      const item = items.get(key);
      if (!item) {
        items.set(key, { key, name, qty: ing.qty, unit: ing.unit, recipes: [e.recipe] });
        continue;
      }
      if (item.qty !== null && ing.qty !== null) item.qty += ing.qty;
      if (!item.recipes.some((r) => r.id === e.recipe.id)) item.recipes.push(e.recipe);
    }
  }
  return [...items.values()];
}

/** The day a chapter's ingredients go in: its step's first moment (the intro's: the very first). */
function dayNeeded({ day, plan }: Planned, chapter: number): string {
  if (!plan?.moments.length) return day!;
  const m = plan.moments.find((x) => x.step === chapter) ?? plan.moments[0];
  return dayOf(new Date(m.at));
}

/**
 * Ticked-off lines and the order you dragged lines into, kept on the phone by ingredient (so
 * they hold across windows and days).
 */
export const useTicks = create<{
  ticked: string[];
  order: string[];
  toggle: (key: string) => void;
  setOrder: (keys: string[]) => void;
}>()(
  persist(
    (set, get) => ({
      ticked: [],
      order: [],
      toggle: (key) => {
        const ticked = get().ticked;
        set({ ticked: ticked.includes(key) ? ticked.filter((k) => k !== key) : [...ticked, key] });
      },
      // Lines dragged into place come first, in that order; ones not in this list keep theirs.
      setOrder: (keys) =>
        set({ order: [...keys, ...get().order.filter((k) => !keys.includes(k))] }),
    }),
    { name: 'salt.grocery-ticks', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/**
 * The list as shown: your dragged order first (lines you never moved keep their place after),
 * then ticked lines sunk to the bottom, each group in that same order.
 */
export function arrange(items: Item[], order: string[], ticked: string[]): Item[] {
  const rank = (i: Item) => {
    const at = order.indexOf(i.key);
    return at === -1 ? order.length + items.indexOf(i) : at;
  };
  const sorted = [...items].sort((a, b) => rank(a) - rank(b));
  return [
    ...sorted.filter((i) => !ticked.includes(i.key)),
    ...sorted.filter((i) => ticked.includes(i.key)),
  ];
}

/** `keys` with the one at `from` moved to `to`. */
export function move<T>(keys: T[], from: number, to: number): T[] {
  const next = [...keys];
  const [k] = next.splice(from, 1);
  next.splice(to, 0, k);
  return next;
}
