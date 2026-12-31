// How often an account may use what costs salt money, a day (docs/limits.md), and whether it said yes to its
// video going to an AI company.
import { admin } from './admin.ts';

type What = 'upload' | 'split' | 'hear' | 'look' | 'recipe' | 'rework' | 'timing' | 'cover';

/**
 * Whether the functions that send something to an AI refuse until that person said yes. On together with the app that asks
 * (frontend turns it on in that commit): before, nobody could say yes.
 */
const ASK_FIRST = false;

/** The answer for someone who has had their day's worth, else null; a failed count lets them on. And for
 * somebody who hasn't said yes to the AI: 428, and there a failed look refuses. */
export async function tooMuch(person: string, what: What): Promise<Response | null> {
  if (ASK_FIRST && what !== 'upload') {
    const { data: yes, error } = await admin.rpc('may_read', { person });
    if (error) console.error('limits: may_read', error.message);
    if (!yes)
      return Response.json({ error: 'Salt asks before it reads your video.' }, { status: 428 });
  }
  const { data, error } = await admin.rpc('use_up', { person, what });
  if (error) console.error('limits', error.message);
  if (error || data) return null;
  console.warn('limits:', person, 'reached', what);
  return Response.json({ error: 'That’s a lot for one day. Try again tomorrow.' }, { status: 429 });
}
