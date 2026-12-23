import { dayOf, MEALS, type CalendarEntry, type Meal } from '@/data';

export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' } as const;

/** When each meal is ready unless you say otherwise, in minutes after midnight. */
const MEAL_TIME: Record<Meal, number> = {
  breakfast: 9 * 60,
  lunch: 12 * 60 + 30,
  dinner: 19 * 60,
};

/** A day ("2026-12-26") and minutes after midnight as a moment, on the phone's clock. */
export const momentOn = (day: string, minutes: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 0, minutes).getTime();
};

export const mealAt = (day: string, meal: Meal) => momentOn(day, MEAL_TIME[meal]);

/** The meal of its day nearest to a time. */
export const nearestMeal = (at: number) => {
  const day = dayOf(new Date(at));
  const off = (m: Meal) => Math.abs(mealAt(day, m) - at);
  return MEALS.reduce((best, m) => (off(m) < off(best) ? m : best));
};

/** When a planned recipe should be ready: its own time, else its meal's. Null in Anytime. */
export const readyOf = ({ day, meal, readyAt }: Pick<CalendarEntry, 'day' | 'meal' | 'readyAt'>) =>
  day === null ? null : readyAt ? new Date(readyAt).getTime() : mealAt(day, meal);
