export type DayPickerProps = {
  /** "2026-12-26"; only from `first` to `last` can be chosen. */
  day: string;
  first: string;
  last: string;
  /** Whether it can be ready on that day. */
  works: (day: string) => boolean;
  onDay: (day: string) => void;
};
export type TimePickerProps = {
  label: string;
  at: number;
  /** The only times there are: from this one to that, on the quarter hour, all on one day. */
  first: number;
  last: number;
  onAt: (at: number) => void;
};
