import { useRecipe } from '@/data';
import { useCommentsFlow } from '@/lib/comments-flow';
import { useEditFlow } from '@/lib/edit-flow';

import { CommentsSheet } from './comments-sheet';
import { EditRecipeSheet } from './edit-recipe-sheet';

/** Mounted once at the root: the comments sheet for a recipe opened outside the player. */
export function CommentsFlow() {
  const { recipeId, open, close } = useCommentsFlow();
  return recipeId ? <CommentsSheet recipeId={recipeId} open={open} onClose={close} /> : null;
}

/** Edit details for one of your recipes, opened from outside the player (Home's ⋯). */
export function EditFlow() {
  const { recipeId, open, close } = useEditFlow();
  // Your recipe is already cached from Home, so this doesn't fetch.
  const { data: recipe } = useRecipe(recipeId ?? '');
  return recipe && recipeId ? (
    <EditRecipeSheet recipe={recipe} open={open} onClose={close} />
  ) : null;
}
