import { create } from 'zustand';

/**
 * Comments opened from outside the player (a Home card's comment button): which recipe's,
 * and whether the sheet is up. The sheet lives in the Recipe feature (CommentsFlow), mounted
 * once at the root.
 */
export const useCommentsFlow = create<{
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
