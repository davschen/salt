import type { useRouter } from 'expo-router';

import type { NewsKind } from '@/data';
import { useCommentsFlow } from '@/lib/comments-flow';

/** Where a piece of news goes when you tap it, in the list or on the lock screen. */
export function openNews(
  router: ReturnType<typeof useRouter>,
  { kind, recipeId, commentId }: { kind: NewsKind; recipeId?: string; commentId?: string },
) {
  if (kind === 'subscriber') router.push('/subscribers');
  else if (kind === 'payout' || kind === 'payoutNeeds') router.push('/earnings');
  else if (!recipeId) router.push('/notifications');
  else if (kind === 'reply' || kind === 'comment')
    useCommentsFlow.getState().show(recipeId, commentId);
  else router.push(`/recipe/${recipeId}`);
}
