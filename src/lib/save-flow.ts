import { create } from 'zustand';

import { useMe } from '@/data';

/**
 * Saving, like Instagram: the bookmark saves to All, and a short bar offers "Add to collection",
 * which opens a drawer with your collections. This is the shared state; the bar and drawer live in
 * the Saves feature (SaveFlow), mounted once at the root.
 */
type Flow = {
  /** The recipe the bar or drawer is about. */
  recipeId: string | null;
  bar: boolean;
  drawer: boolean;
  saved: (recipeId: string) => void;
  openDrawer: (recipeId?: string) => void;
  close: () => void;
};

export const useSaveFlow = create<Flow>()((set, get) => ({
  recipeId: null,
  bar: false,
  drawer: false,
  saved: (recipeId) => set({ recipeId, bar: true }),
  openDrawer: (recipeId) => set({ recipeId: recipeId ?? get().recipeId, bar: false, drawer: true }),
  close: () => set({ bar: false, drawer: false }),
}));

/** The bookmark's action: saves to All (and shows the bar), or unsaves. */
export function useSave() {
  const toggle = useMe((m) => m.toggle);
  const saved = useSaveFlow((f) => f.saved);
  return (recipeId: string) => {
    const was = useMe.getState().saved.includes(recipeId);
    toggle('saved', recipeId);
    if (!was) saved(recipeId);
  };
}

/** Opens the collection drawer for a recipe (long press on a bookmark, or a menu). */
export const openSaveDrawer = (recipeId: string) => useSaveFlow.getState().openDrawer(recipeId);
