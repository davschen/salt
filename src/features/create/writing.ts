import { create } from 'zustand';

/** Between leaving one field and arriving in the next. */
const HOP = 150;

/** Whether any text of the recipe is being edited, so what's at the bottom can step aside. */
export const useWriting = create<{ on: boolean }>(() => ({ on: false }));

let leaving: ReturnType<typeof setTimeout> | undefined;

/** For a text field. Going from one straight to another counts as staying. */
export const writing = {
  onFocus: () => {
    clearTimeout(leaving);
    useWriting.setState({ on: true });
  },
  onBlur: () => {
    clearTimeout(leaving);
    leaving = setTimeout(() => useWriting.setState({ on: false }), HOP);
  },
};
