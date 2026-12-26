import { useLocalSearchParams } from 'expo-router';

import { useRecipe } from '@/data';
import { useCooksReady } from '@/lib/cooks';
import { NotHere } from '@/lib/not-here';

import { Cook } from './cook';
import { CookFlight } from './cook-flight';

/** /cook/[id]: loads the recipe, then cooks it step by step. */
export function CookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const asked = useRecipe(id);
  const { data: recipe } = asked;
  const ready = useCooksReady();
  return (
    // Another recipe in its place starts anew.
    <CookFlight key={id} recipeId={id}>
      {(close) =>
        recipe && ready ? (
          <Cook recipe={recipe} onClose={close} />
        ) : (
          <NotHere dark what="recipe" asked={asked} close={close} />
        )
      }
    </CookFlight>
  );
}
