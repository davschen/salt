export type TimeButtonProps = {
  mode: 'date' | 'time';
  /** What it's for, for a screen reader: "Day", "Ready at". */
  label: string;
  /** What it says: "Tomorrow", "7:00 PM". */
  says: string;
  /** What you have, and the first and the last there are, as moments. */
  at: number;
  first: number;
  last: number;
  /** Which edge of the button what opens is in line with: the right one unless it says so. */
  edge?: 'left' | 'right';
  onPick: (at: number) => void;
};

/** Times are by the quarter hour, in minutes. */
export const QUARTER = 15;
