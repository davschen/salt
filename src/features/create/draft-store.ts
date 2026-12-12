import { create } from 'zustand';

import type { Access } from '@/data';

import { addMark, chapterKey, removeMark } from '@/lib/chapters';

import type { Clip } from '@/lib/use-clip';

export type { Clip };

type Draft = {
  clip: Clip | null;
  intro: boolean;
  marks: number[];
  /** Chapter descriptions keyed by chapter start (chapterKey). */
  text: Record<string, string>;
  /** Each step's ingredients as typed, one per line, keyed the same way. */
  ingredients: Record<string, string>;
  title: string;
  description: string;
  serves: number;
  access: Access;
  /** Sample only: payouts are set up in the backend later. */
  payoutsReady: boolean;
};

type Actions = {
  start: (clip: Clip) => void;
  split: (t: number) => void;
  unsplit: (index: number) => void;
  describe: (start: number, value: string) => void;
  listIngredients: (start: number, value: string) => void;
  setIntro: (intro: boolean) => void;
  set: (
    patch: Partial<Pick<Draft, 'title' | 'description' | 'serves' | 'access' | 'payoutsReady'>>,
  ) => void;
  reset: () => void;
};

const blank: Draft = {
  clip: null,
  intro: true,
  marks: [0],
  text: {},
  ingredients: {},
  title: '',
  description: '',
  serves: 4,
  access: 'free',
  payoutsReady: false,
};

/** The recipe being created. Used only by the create feature. */
export const useDraft = create<Draft & Actions>()((set) => ({
  ...blank,
  start: (clip) => set({ ...blank, clip }),
  split: (t) => set((d) => ({ marks: addMark(d.marks, t, d.clip?.duration ?? 0) })),
  unsplit: (index) => set((d) => ({ marks: removeMark(d.marks, index) })),
  describe: (start, value) => set((d) => ({ text: { ...d.text, [chapterKey(start)]: value } })),
  listIngredients: (start, value) =>
    set((d) => ({ ingredients: { ...d.ingredients, [chapterKey(start)]: value } })),
  setIntro: (intro) => set({ intro }),
  set: (patch) => set(patch),
  reset: () => set(blank),
}));
