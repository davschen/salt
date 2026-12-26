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
