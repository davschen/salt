export type SegmentedProps<T extends string> = {
  /** The choices, in order. */
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** For screen readers: what is being chosen ("Meal", "View"). */
  label: string;
};
