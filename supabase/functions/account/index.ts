// Deletes the signed-in person's account for good (App Store rule 5.1.1(v)). What happens is in _shared/leave.ts.
// GET → { subscribers, on }: how many people pay them, and the day it would all be deleted; null: at once.
// DELETE → { deleted: true }, or, when people pay them, { deleted: false, on }: from now on only those people see their
//   recipes, and on that day everything is deleted.
// POST { stay: true } → { deleted: false, on: null }: they take it back.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { admin } from '../_shared/admin.ts';
import { deletePerson, leaving, startLeaving, stay } from '../_shared/leave.ts';
import { json, noStripe, stripe } from '../_shared/stripe.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    try {
      if (req.method === 'GET') return json(await leaving(admin, me));
      // What they pay couldn't be ended: then nothing is deleted.
      if (!stripe) return noStripe();
      if (req.method === 'POST') {
        if (!(await req.json().catch(() => ({}))).stay) return json({ error: 'Stay?' }, 400);
        await stay(stripe, admin, me);
        return json({ deleted: false, on: null });
      }
      if (req.method !== 'DELETE') return json({ error: 'Use GET, POST or DELETE' }, 405);
      const on = await startLeaving(stripe, admin, me);
      if (on) return json({ deleted: false, on });
      await deletePerson(stripe, admin, me);
      return json({ deleted: true, on: null });
    } catch (e) {
      console.error(
        'account',
        String((e as Error).message)
          .split('\n')[0]
          .slice(0, 200),
      );
      return json({ error: 'That didn’t work. Try again.' }, 502);
    }
  }),
};
