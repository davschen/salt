import { db, live } from './backend';
import { useMe, type LinkProblem } from './me';

const FITS = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * What's wrong with a link, before it's asked for: its letters, or that somebody has it now. The rest (one somebody
 * had before, a word salt needs) only `changeLink` knows, since asking there keeps it.
 */
export async function checkLink(wanted: string): Promise<LinkProblem | null> {
  if (!FITS.test(wanted) || wanted.length < 2 || wanted.length > 30) return 'letters';
  if (wanted === useMe.getState().link) return null;
  if (!live) return wanted === 'maria' ? 'taken' : null;
  const { data } = await db().from('profiles').select('id').eq('link', wanted).maybeSingle();
  return data ? 'taken' : null;
}

/** Whose link it is: their id, null for nobody's. Throws when it can't be asked. */
export async function creatorAt(link: string): Promise<string | null> {
  if (!live) return link === 'maria' ? 'c-maria' : null;
  const { data, error } = await db().from('profiles').select('id').eq('link', link).maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/**
 * The address that opens your page, or null without one. For the owner it's a look at it with everything on it, good for an hour:
 * ask for it when it's tapped, open it, and never share or show it.
 */
export async function myPage(): Promise<string | null> {
  const { link } = useMe.getState();
  if (!live) return link ? `https://cookwithsalt.com/${link}` : null;
  const { data, error } = await db().rpc('my_page');
  if (error) throw error;
  return data as string | null;
}
