import { create } from 'zustand';

import { canWatch, today, useMe, type Creator, type Recipe } from '@/data';

/**
 * Planning a recipe: the calendar-add button's shared state. The drawer (which day and meal)
 * and the "subscribe first" bar live in the Calendar feature (CalendarFlow), mounted once at the
 * root.
 */
type Flow = {
  /** The entry the add drawer is placing. */
  entryId: string | null;
  drawer: boolean;
  /** A paid recipe's creator, while the "subscribe to add" bar shows. */
  locked: Creator | null;
  /** The recipe it's about: if they subscribe, that's what brought them. */
  lockedRecipe?: string;
  /** The bar is for an entry whose subscription ended ("Resubscribe"), not a new add. */
  lapsed: boolean;
  openDrawer: (entryId: string) => void;
  close: () => void;
  showLocked: (creator: Creator, lapsed?: boolean, recipeId?: string) => void;
  hideLocked: () => void;
};

export const useCalendarFlow = create<Flow>()((set) => ({
  entryId: null,
  drawer: false,
  locked: null,
  lapsed: false,
  openDrawer: (entryId) => set({ entryId, drawer: true, locked: null }),
  close: () => set({ drawer: false }),
  showLocked: (creator, lapsed = false, lockedRecipe) =>
    set({ locked: creator, lapsed, lockedRecipe }),
  hideLocked: () => set({ locked: null }),
}));

/** Whether a recipe is on your calendar (any day, or Anytime). */
export const useOnCalendar = (recipeId: string) =>
  useMe((m) => m.calendar.some((e) => e.recipeId === recipeId));

/**
 * The calendar-add button's action. A paid recipe you haven't unlocked shows the subscribe bar;
 * one already on your calendar opens the drawer where it is (its next day, else Anytime);
 * anything else goes in Anytime at once and the drawer opens to give it a day.
 */
export function addToCalendar(recipe: Recipe) {
  const me = useMe.getState();
  const flow = useCalendarFlow.getState();
  if (!canWatch(recipe, me)) {
    flow.showLocked(recipe.creator, false, recipe.id);
    return 'locked' as const;
  }
  const mine = me.calendar.filter((e) => e.recipeId === recipe.id);
  if (mine.length) {
    const now = today();
    const next =
      mine.filter((e) => e.day && e.day >= now).sort((a, b) => a.day!.localeCompare(b.day!))[0] ??
      mine.find((e) => !e.day) ??
      mine[mine.length - 1];
    flow.openDrawer(next.id);
    return 'open' as const;
  }
  flow.openDrawer(me.addToCalendar(recipe.id));
  return 'added' as const;
}
