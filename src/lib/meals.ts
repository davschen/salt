import type { Meal } from '@/data';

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
