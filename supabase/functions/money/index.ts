// Money that has to go back, the nightly check, and the emails about both. Called by the database: for a refund
// (private.refund), for a check (private.check_payments), and when there's a new alert. Whoever calls it can't say
// what to do: it only does what's written in the database, each thing once.
import { admin as db } from '../_shared/admin.ts';
import { alert, tell } from '../_shared/alert.ts';
import { frontCheck } from '../_shared/front-check.ts';
import { check } from '../_shared/check.ts';
import { askForDays } from '../_shared/days.ts';
import { deletePerson } from '../_shared/leave.ts';
import { refund, squareUp } from '../_shared/refund.ts';
import { json, noStripe, stripe } from '../_shared/stripe.ts';

export default {
  async fetch() {
    if (!stripe) {
      const no = await noStripe();
      await tell();
      return no;
    }
    const { data: days } = await db.rpc('days_to_refund');
    for (const some of days ?? []) await askForDays(stripe, db, some);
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
    const { data: asks } = await db.rpc('next_check');
    if (asks) {
      let said: object;
      try {
        said = await check(stripe, db);
      } catch (e) {
        const why = String((e as Error).message)
          .split('\n')[0]
          .slice(0, 300);
        said = { error: why };
        await alert('check', `The nightly check of payments stopped: ${why}`);
      }
      await db.rpc('check_done', { which: asks, said });
      const missing = await frontCheck().catch((e: Error) => [e.message]);
      if (missing.length)
        await alert('website', `Not everything on cookwithsalt.com comes: ${missing.join(', ')}.`);
      // Creators who left, once everybody has had what they paid for.
      const { data: over } = await db.rpc('gone_by_now');
      for (const id of (over ?? []) as string[])
        try {
          await deletePerson(stripe, db, id);
        } catch (e) {
          const why = String((e as Error).message)
            .split('\n')[0]
            .slice(0, 200);
          await alert(`leaving-${id}`, `An account that should be deleted by now isn't: ${why}`);
        }
    }
    return json({
      refunds: asked?.length ?? 0,
      settled,
      checked: Boolean(asks),
      told: await tell(),
    });
  },
};
