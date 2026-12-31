// Sets Stripe up for this copy (_shared/settings.ts). Called by the database after each deploy, or by hand
// (private.set_up). Whoever calls it can't say what to do, and it only runs when it was asked for there.
import { admin as db } from '../_shared/admin.ts';
import { setUp } from '../_shared/settings.ts';
import { json, noStripe, stripe } from '../_shared/stripe.ts';

export default {
  async fetch() {
    const { data: which } = await db.rpc('next_setup');
    if (!which) return json({ asked: false });
    let said: object;
    if (!stripe) {
      await noStripe();
      said = { missing: ['Its key is missing, or of the other kind'] };
    } else
      try {
        said = await setUp(stripe, db);
      } catch (e) {
        const why = String((e as Error).message)
          .split('\n')[0]
          .slice(0, 300);
        console.error('setup', why);
        said = { missing: [`Setting it up stopped: ${why}`] };
      }
    await db.rpc('setup_done', { which, said });
    return json({ asked: true });
  },
};
