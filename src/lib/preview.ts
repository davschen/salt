import { create } from 'zustand';

import type { Recipe } from '@/data';

/** The recipe being previewed before it's published: the create feature sets it, the player shows it. */
export const usePreview = create<{ recipe: Recipe | null }>(() => ({ recipe: null }));
