import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** How long a place is worth coming back to: long enough for a dough that rests overnight. */
const KEEP = 48 * 3_600_000;

type Place = { step: number; serves?: number; at: number };

/** The step you were on, and how many you were cooking for, in each recipe you started cooking and didn't finish, on this phone. */
export const usePlaces = create<{
  places: Record<string, Place>;
  keep: (recipeId: string, step: number, serves: number) => void;
  forget: (recipeId: string) => void;
}>()(
  persist(
    (set) => ({
      places: {},
      keep: (id, step, serves) =>
        set((s) => ({ places: { ...s.places, [id]: { step, serves, at: Date.now() } } })),
      forget: (id) =>
        set((s) => {
          const { [id]: _, ...places } = s.places;
          return { places };
        }),
    }),
    {
      name: 'salt.cooking',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ places }) => ({ places }),
    },
  ),
);

/** The place to offer to resume at: none when it's old or the recipe got shorter. */
export function placeIn(recipeId: string, steps: number): Place | null {
  const place = usePlaces.getState().places[recipeId];
  return place && Date.now() - place.at < KEEP && place.step < steps ? place : null;
}
