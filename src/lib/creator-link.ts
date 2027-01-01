import { creatorAt } from '@/data';
import { toast } from '@/ui';

/** The second kind is the web page's "Open app": a link to the site from the site would not leave the browser. */
const LINK =
  /^(?:https:\/\/(?:www\.)?|salt:\/\/)cookwithsalt\.com\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?(?:[?#]|$)/i;
export const linkIn = (url: string) => LINK.exec(url)?.[1].toLowerCase();

/**
 * Where an address that opens the app leads: a creator's link (cookwithsalt.com/maria) to their page, or to Home
 * with a word when there's nobody there. Anything else is one of our own, and stays as it is.
 */
export async function redirectSystemPath({ path }: { path: string }) {
  const link = linkIn(path);
  if (!link) return path;
  // The app stands on its opening screen meanwhile: better Home than a long wait.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(no, 6000, new Error('late'));
  });
  try {
    const id = await Promise.race([find(link), late]);
    if (id) return `/creator/${id}`;
    toast('Nobody has that link any more');
  } catch {
    toast('That page didn’t open. Check your connection and try the link again');
  } finally {
    clearTimeout(timer);
  }
  return '/';
}

/** A creator's page from what was copied: theirs, or nothing when it's no link of ours or nobody's. */
export async function creatorPage(copied: string) {
  if (!linkIn(copied)) return null;
  const to = await redirectSystemPath({ path: copied });
  return to === '/' ? null : to;
}

async function find(link: string) {
  const id = await creatorAt(link);
  if (id) return id;
  // A link somebody had before: only the website knows where it went.
  const now = linkIn((await fetch(`https://cookwithsalt.com/${link}`)).url);
  return now && now !== link ? creatorAt(now) : null;
}
