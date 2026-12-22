/**
 * Calendar days as plain strings ("2026-12-20", the person's own time zone), so a day never
 * shifts with time zones the way a Date at midnight can.
 */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** A date's day, in local time. */
export const dayOf = (d: Date): Day =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Noon on a day (safe from daylight-saving edges when adding days). */
export const dateOf = (day: Day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const today = (): Day => dayOf(new Date());

export const addDays = (day: Day, n: number): Day => {
  const d = dateOf(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
};

/** The Sunday a day's week starts on. */
export const weekStart = (day: Day): Day => addDays(day, -dateOf(day).getDay());

/** Whole days from `a` to `b` (negative when b is earlier). */
export const daysBetween = (a: Day, b: Day) =>
  Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 86_400_000);

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const weekday = (day: Day) => WEEKDAYS[dateOf(day).getDay()];
/** "Saturday". */
export const weekdayName = (day: Day) =>
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
    dateOf(day).getDay()
  ];
export const dayNumber = (day: Day) => dateOf(day).getDate();
/** "Tue, Dec 22". */
export const shortDate = (day: Day) =>
  `${weekday(day)}, ${MONTHS[dateOf(day).getMonth()]} ${dayNumber(day)}`;
/** "Dec 22". */
export const monthDay = (day: Day) => `${MONTHS[dateOf(day).getMonth()]} ${dayNumber(day)}`;
/** "December 2026". */
export const monthTitle = (day: Day) =>
  `${MONTH_NAMES[dateOf(day).getMonth()]} ${dateOf(day).getFullYear()}`;
/** The first of a day's month. */
export const monthStart = (day: Day) => `${day.slice(0, 8)}01`;
/** The first of the month `n` months away. */
export const addMonths = (day: Day, n: number): Day => {
  const d = dateOf(monthStart(day));
  d.setMonth(d.getMonth() + n);
  return dayOf(d);
};
