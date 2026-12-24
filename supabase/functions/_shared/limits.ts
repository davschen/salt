// How often an account may use what costs salt money, a day (docs/limits.md).
import { admin } from './admin.ts';

type What = 'upload' | 'split' | 'hear' | 'look' | 'recipe' | 'rework' | 'timing' | 'cover';

/** The answer for someone who has had their day's worth, else null. A failed count lets them on. */
export async function tooMuch(person: string, what: What): Promise<Response | null> {
  const { data, error } = await admin.rpc('use_up', { person, what });
  if (error) console.error('limits', error.message);
  if (error || data) return null;
  console.warn('limits:', person, 'reached', what);
  return Response.json({ error: 'That’s a lot for one day. Try again tomorrow.' }, { status: 429 });
}
