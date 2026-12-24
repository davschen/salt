import type { ReactNode } from 'react';

export type PickOverProps = {
  mode: 'date' | 'time';
  /** "Day", "Ready at": what it says to a screen reader, with the date or time. */
  label: string;
  /** What you have, and the first and the last there are, as moments. */
  at: number;
  first: number;
  last: number;
  onPick: (at: number) => void;
  /** What you see and tap. */
  children: ReactNode;
};

/** Times are by the quarter hour, in minutes. */
export const QUARTER = 15;
