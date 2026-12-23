import { errorText, logEvent, useMe } from '@/data';
import { toast } from '@/ui';

/** News about someone you follow, on or off; says so if it didn't work. */
export const hearFrom = (creatorId: string, on: boolean) =>
  useMe
    .getState()
    .setQuiet(creatorId, !on)
    .catch((e: unknown) => {
      logEvent('error', 'news', errorText(e));
      toast('That didn’t work. Check your connection and try again');
    });
