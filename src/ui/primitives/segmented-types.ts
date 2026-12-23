export type SegmentedProps<T extends string> = {
  /** The choices, in order. */
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** For screen readers: what is being chosen ("Meal", "View"). */
  label: string;
  /**
   * iOS only: `menu` is the system's pop-up button (the current value; tap for the choices),
   * for a setting in a list row. Elsewhere it stays a segmented control.
   */
  look?: 'segmented' | 'menu';
};
