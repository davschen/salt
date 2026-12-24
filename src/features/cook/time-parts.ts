/** A time as a wheel shows it. */
export type Parts = { hour: number; minute: number; pm: boolean };

const QUARTER = 15 * 60_000;

export const partsOf = (at: number): Parts => {
  const date = new Date(at);
  return {
    hour: date.getHours() % 12 || 12,
    minute: Math.floor(date.getMinutes() / 15) * 15,
    pm: date.getHours() >= 12,
  };
};

/** What the wheels say, on the day of `on`. */
export const timeOf = ({ hour, minute, pm }: Parts, on: number) =>
  new Date(on).setHours((hour % 12) + (pm ? 12 : 0), minute, 0, 0);

/** The nearest time that works: the wheels roll back to it. */
export const inside = (at: number, first: number, last: number) =>
  Math.max(first, Math.min(last, at));

/** Every time that works, on the quarter hour (and `first` itself, which may be an odd one: now). */
export function quarters(first: number, last: number) {
  const all = [first];
  for (let at = (Math.floor(first / QUARTER) + 1) * QUARTER; at <= last; at += QUARTER)
    all.push(at);
  return all;
}
