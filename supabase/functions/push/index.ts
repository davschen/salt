// Tells phones about news through Expo's push service. The database calls it when there's news
// (migration news), and every hour with { payouts: true } to look for money that has left. Safe to
// call any time: each piece of news is sent once. Nobody's words are logged.
import { admin } from '../_shared/admin.ts';
import { missingFrom } from '../_shared/payout-needs.ts';
import { messages, type Message, type Waiting } from '../_shared/push.ts';
import { json, stripe } from '../_shared/stripe.ts';

/** Expo takes this many at a time. */
const BATCH = 100;
const DAYS = 3 * 86_400;

async function send(batch: Message[]) {
  const answer = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(batch),
  });
  if (!answer.ok) throw new Error(`Expo answered ${answer.status}`);
  const { data } = await answer.json();
  // salt isn't on that phone any more.
  const gone = batch.flatMap((m, i) =>
    data?.[i]?.details?.error === 'DeviceNotRegistered' ? m.to : [],
  );
  if (gone.length) await admin.from('push_tokens').delete().in('token', gone);
}

/** Once a day: creators Stripe needs something more from hear it here, once a month at most. */
async function needs() {
  if (!stripe) return;
  const { data } = await admin
    .from('billing')
    .select('profile_id,stripe_account_id,profile:profiles!inner(payouts_ready)')
    .not('stripe_account_id', 'is', null)
    .eq('profile.payouts_ready', true);
  const month = new Date().toISOString().slice(0, 7);
  for (const { profile_id, stripe_account_id: id } of data ?? []) {
    try {
      const { requirements } = await stripe.v2.core.accounts.retrieve(id, {
        include: ['requirements'],
      });
      if (!missingFrom(requirements?.entries).length) continue;
      const row = { person_id: profile_id, kind: 'payoutNeeds', payout_id: `needs-${id}-${month}` };
      const { error } = await admin
        .from('news')
        .upsert(row, { onConflict: 'payout_id', ignoreDuplicates: true });
      if (error) throw error;
    } catch (e) {
      console.error('needs of one creator', (e as Error).message);
    }
  }
}

/** Payouts Stripe has sent off, each told once, with its real amount. */
async function payouts() {
  if (!stripe) return;
  const { data } = await admin
    .from('billing')
    .select('profile_id,stripe_account_id')
    .not('stripe_account_id', 'is', null);
  const since = Math.floor(Date.now() / 1000) - DAYS;
  for (const { profile_id, stripe_account_id } of data ?? []) {
    try {
      const { data: some } = await stripe.payouts.list(
        { created: { gte: since }, limit: 20 },
        { stripeAccount: stripe_account_id },
      );
      const left = some.filter((p) => p.status === 'in_transit' || p.status === 'paid');
      if (!left.length) continue;
      const { error } = await admin.from('news').upsert(
        left.map((p) => ({
          ...{ person_id: profile_id, kind: 'payout', payout_id: p.id, amount_cents: p.amount },
        })),
        { onConflict: 'payout_id', ignoreDuplicates: true },
      );
      if (error) throw error;
    } catch (e) {
      console.error('payouts of one creator', (e as Error).message);
    }
  }
}

Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  if (body?.payouts) {
    await payouts();
    // Morning in America.
    if (new Date().getUTCHours() === 17) await needs();
  }
  let sent = 0;
  // A thousand at a time, until there's nothing left.
  for (let round = 0; round < 50; round++) {
    const { data, error } = await admin.rpc('claim_news');
    if (error) return json({ error: 'Try again' }, 500);
    const waiting = data as Waiting[];
    if (!waiting.length) break;
    const all = messages(waiting);
    for (let i = 0; i < all.length; i += BATCH)
      await send(all.slice(i, i + BATCH)).then(
        () => (sent += Math.min(BATCH, all.length - i)),
        (e) => console.error('push', (e as Error).message),
      );
  }
  if (sent) console.log('push: told', sent, 'phones');
  return json({ sent });
});
