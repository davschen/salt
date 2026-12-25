import { useKeepStarts } from '@/lib/starts';

/** No notifications in a browser; the bar still says when to start what's planned. */
export function CookNotices() {
  useKeepStarts();
  return null;
}
