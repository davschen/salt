import { useRouter } from 'expo-router';

import { errorText, logEvent, useFindComment, type NewsKind } from '@/data';
import { useNowPlaying } from '@/lib/now-playing';
import { toast } from '@/ui';

/** Where a piece of news goes when you tap it, in the list or on the lock screen. */
export function useOpenNews() {
  const router = useRouter();
  const find = useFindComment();
  /** The recipe standing still where the comment is about, with that step's comments up; without a step all of them. */
  const openComment = async (recipeId: string, commentId: string) => {
    try {
      const comment = await find(recipeId, commentId);
      if (!comment) return toast('That comment isn’t there any more');
      const { step: number, moment } = comment;
      const step =
        number === undefined || moment === undefined ? undefined : { step: { number, moment } };
      useNowPlaying.getState().setTalkAt(recipeId, { point: commentId, ...step });
      router.push(`/recipe/${recipeId}`);
    } catch (e) {
      logEvent('error', 'news', errorText(e));
      toast('Couldn’t open that. Check your connection and try again');
    }
  };
  return ({
    kind,
    recipeId,
    commentId,
  }: {
    kind: NewsKind;
    recipeId?: string;
    commentId?: string;
  }) => {
    if (kind === 'subscriber') router.push('/subscribers');
    else if (kind === 'payout' || kind === 'payoutNeeds') router.push('/earnings');
    else if (!recipeId) router.push('/notifications');
    else if (commentId && (kind === 'reply' || kind === 'comment'))
      void openComment(recipeId, commentId);
    else router.push(`/recipe/${recipeId}`);
  };
}
