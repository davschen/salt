import { create } from 'zustand';

/**
 * Editing your recipe from outside the player (a Home card's ⋯): which recipe, and whether the
 * sheet is up. The sheet lives in the Recipe feature (EditFlow), mounted once at the root.
 */
export const useEditFlow = create<{
  recipeId: string | null;
  open: boolean;
  show: (recipeId: string) => void;
  close: () => void;
}>()((set) => ({
  recipeId: null,
  open: false,
  show: (recipeId) => set({ recipeId, open: true }),
  close: () => set({ open: false }),
}));
