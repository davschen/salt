import { postPhoto } from '@/data';
import { toast } from '@/ui';

/** "Post" or "Skip" after cooking: the page can close at once, the rest happens behind it. */
export const postCook = (recipeId: string, photo?: string) =>
  postPhoto(recipeId, photo, (again) =>
    toast(photo ? 'Your photo didn’t go up' : 'That didn’t save', {
      ...{ label: 'Try again', onPress: again },
    }),
  );
