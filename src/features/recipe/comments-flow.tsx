import { useRouter } from 'expo-router';

import { useCommentsFlow } from '@/lib/comments-flow';
import { CommentsSheet } from '@/lib/comments-sheet';
import { useNowPlaying } from '@/lib/now-playing';

/** Mounted once at the root: the comments sheet for a recipe opened outside the player. */
export function CommentsFlow() {
  const router = useRouter();
  const { recipeId, commentId, open, close } = useCommentsFlow();
  return recipeId ? (
    <CommentsSheet
      recipeId={recipeId}
      point={commentId}
      onMoment={(moment) => {
        useNowPlaying.getState().setStartAt(recipeId, moment);
        router.push(`/recipe/${recipeId}`);
      }}
      open={open}
      onClose={close}
    />
  ) : null;
}
