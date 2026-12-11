import { create } from 'zustand';

import type { Access } from '@/data';

import { addMark, chapterKey, removeMark } from './chapters';

/** The video a recipe is built on: a picked file, or a sample clip in the stand-in camera roll. */
export type Clip = { uri?: string; duration: number; hue: number };

type Draft = {
  clip: Clip | null;
  intro: boolean;
  marks: number[];
  /** Chapter descriptions keyed by chapter start (chapterKey). */
  text: Record<string, string>;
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
  setIntro: (intro) => set({ intro }),
  set: (patch) => set(patch),
  reset: () => set(blank),
}));
