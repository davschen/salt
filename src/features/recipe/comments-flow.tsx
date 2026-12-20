import { useCommentsFlow } from '@/lib/comments-flow';

import { CommentsSheet } from './comments-sheet';

/** Mounted once at the root: the comments sheet for a recipe opened outside the player. */
export function CommentsFlow() {
  const { recipeId, open, close } = useCommentsFlow();
  return recipeId ? <CommentsSheet recipeId={recipeId} open={open} onClose={close} /> : null;
}
