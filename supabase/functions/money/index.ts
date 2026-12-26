// Money that has to go back. Called by the database when a refund is asked for (private.refund), and every night. Whoever
// calls it can't say what to do: it only does what's written in the database, each thing once.
import { admin as db } from '../_shared/admin.ts';
import { alert } from '../_shared/alert.ts';
import { refund, squareUp } from '../_shared/refund.ts';
import { json, noStripe, stripe } from '../_shared/stripe.ts';

export default {
  async fetch() {
    if (!stripe) return noStripe();
    const { data: asked, error } = await db.rpc('next_refunds');
    if (error) return json({ error: 'Try again' }, 500);
    for (const { id, payment, why, cents } of asked ?? []) {
      let said: object;
      let done = true;
      try {
        said = (await refund(stripe, payment, {
          why,
          cents: cents ?? undefined,
          key: `asked-${id}`,
        })) ?? {
          note: 'It was all back already',
        };
      } catch (e) {
        said = {
          error: String((e as Error).message)
            .split('\n')[0]
            .slice(0, 300),
        };
        done = false;
        await alert(`refund-${id}`, `Refund ${id} of ${payment} didn't work yet.`);
      }
      await db.rpc('refund_done', { which: id, said, done });
    }
    // Creators' parts that didn't come back the first time.
    const { data: open } = await db.rpc('unsettled');
    let settled = 0;
    for (const charge of (open ?? []) as string[])
      try {
        settled += Number(await squareUp(stripe, db, charge));
      } catch (e) {
        console.error('money', charge, (e as Error).message);
      }
    return json({ refunds: asked?.length ?? 0, settled });
  },
};
