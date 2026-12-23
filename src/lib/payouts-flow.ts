import { create } from 'zustand';

/** What the screen that asked shows when it's over: nothing when payouts work. */
type Done = (trouble: string) => void;

/**
 * Setting up payouts, from Earnings or a new recipe. The sheet and Stripe's sign-up live in the
 * Payouts feature (PayoutsFlow), mounted once at the root.
 */
export const usePayoutsFlow = create<{
  open: boolean;
  done: Done;
  start: (done: Done) => void;
  close: () => void;
}>()((set) => ({
  open: false,
  done: () => {},
  start: (done) => set({ open: true, done }),
  close: () => set({ open: false }),
}));
