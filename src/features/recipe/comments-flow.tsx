import { useCommentsFlow } from '@/lib/comments-flow';

import { CommentsSheet } from './comments-sheet';

/** Mounted once at the root: the comments sheet for a recipe opened outside the player. */
export function CommentsFlow() {
  const { recipeId, commentId, open, close } = useCommentsFlow();
  return recipeId ? (
    <CommentsSheet recipeId={recipeId} point={commentId} open={open} onClose={close} />
  ) : null;
}
