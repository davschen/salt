import { useLocalSearchParams } from 'expo-router';

import { useRecipe } from '@/data';
import { useCooksReady } from '@/lib/cooks';

import { Cook } from './cook';

/** /cook/[id]: loads the recipe, then cooks it step by step. */
export function CookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe } = useRecipe(id);
  const ready = useCooksReady();
  return recipe && ready ? <Cook recipe={recipe} /> : null;
}
