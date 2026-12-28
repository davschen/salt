// Subscribing, done on the server so the app can't grant itself access.
// POST { creatorId, plan: 'month', returnUrl, recipeId? (the one they came from) } → { url } of Stripe Checkout to open
//   (with the creator's free trial for fans who haven't subscribed to them before), or { subscribed } if they are already.
//   423 while subscribing is closed: the switch (private.payments), or this copy's Stripe key isn't right.
// POST { card: true, returnUrl, creatorId? (whose payment was declined) } → { url } of Stripe's page to change the card they pay everything with. What was declined
//   is paid with the new one at once (stripe-webhook). When their bank only wants a yes, it's the page to give it.
//   POST for a creator they cancelled and still have: it goes on. For one whose free trial ended with a declined card: that page too.
// DELETE { creatorId } → cancels: at the end of the paid period with Stripe, at once for samples and for who never paid.
// Access itself is written from what Stripe says (_shared/subscriptions.ts), never here.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { alert } from '../_shared/alert.ts';
import { LOOK, OPEN_FOR, WAYS } from '../_shared/checkout.ts';
import { BANK, missingFrom } from '../_shared/payout-needs.ts';
import {
  backUrl,
  billing,
  COPY,
  customerFor,
  json,
  noStripe,
  pricesFor,
  stripe,
} from '../_shared/stripe.ts';
import { toConfirm } from '../_shared/accounts.ts';
import { portal } from '../_shared/settings.ts';
import { customersOf, end, syncPair, termsOf } from '../_shared/subscriptions.ts';
import { effectiveFee, trialDaysFor } from '../_shared/pricing.ts';
import { renewalConsent } from '../_shared/renewals.ts';

const closed = () =>
  json({ error: 'Subscribing is closed for a moment. Try again later.', closed: true }, 423);

/** Whether Stripe can pay this creator right now, asked at this moment. */
async function canBePaid(account: string) {
  const now = await stripe!.v2.core.accounts.retrieve(account, {
    include: ['configuration.recipient', 'requirements'],
  });
  const status =
    now.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
  return status === 'active' && !missingFrom(now.requirements?.entries).includes(BANK);
}

/** What went wrong stays here; they get words, and nothing was charged. */
const failed = (e: unknown) => {
  console.error(
    'subscribe',
    String((e as Error).message)
      .split('\n')[0]
      .slice(0, 300),
  );
  return json({ error: 'Stripe didn’t answer. Try again in a moment.' }, 502);
};

export default {
  fetch: withSupabase({ auth: 'user' }, (req, ctx) => answer(req, ctx).catch(failed)),
};

/** Stripe's page for another card, or the one where the bank gets its yes. */
async function cardPage(s: Stripe, customers: string[], returnUrl: unknown, creator?: string) {
  for (const c of customers) {
    const confirm = await toConfirm(s, c);
    if (confirm) return confirm;
  }
  // Each has a card of its own: the one that pays this creator, else one that was declined, else the last that pays.
  let customer = customers[0];
  let best = 0;
  for (const c of customers)
    for await (const sub of s.subscriptions.list({ customer: c })) {
      const good = sub.metadata.creator_id === creator ? 3 : sub.status === 'past_due' ? 2 : 1;
      if (good > best) [best, customer] = [good, c];
    }

  const page = await s.billingPortal.sessions.create({
    ...{ customer, return_url: backUrl(returnUrl) },
    configuration: await portal(s),
  });
  return page.url;
}

// deno-lint-ignore no-explicit-any
async function answer(req: Request, ctx: any): Promise<Response> {
  if (req.method !== 'POST' && req.method !== 'DELETE')
    return json({ error: 'Method not allowed' }, 405);
  const fan = ctx.userClaims?.id;
  const { creatorId, plan, returnUrl, recipeId, card } = await req.json().catch(() => ({}));
  if (fan && card && req.method === 'POST') {
    if (!stripe) return noStripe();
    const payers = await customersOf(ctx.supabaseAdmin, fan);
    if (!payers.length) return json({ error: 'You don’t pay for anything yet' }, 400);
    return json({ url: await cardPage(stripe, payers, returnUrl, creatorId) });
  }
  if (!fan || typeof creatorId !== 'string') return json({ error: 'creatorId is required' }, 400);
  if (creatorId === fan) return json({ error: "You can't subscribe to yourself" }, 400);
  const db = ctx.supabaseAdmin;
  // The database checks it's this creator's.
  const from = typeof recipeId === 'string' && /^[0-9a-f-]{36}$/i.test(recipeId) ? recipeId : null;

  const { data: current, error: unread } = await db
    .from('subscriptions')
    .select('sample')
    .match({ fan_id: fan, creator_id: creatorId })
    .maybeSingle();
  if (unread) return json({ error: unread.message }, 500);
  const customers = await customersOf(db, fan);
  const pair = customers.length ? { fan, creator: creatorId } : null;

  if (req.method === 'DELETE') {
    if (current && !current.sample && !stripe) return noStripe();
    // What Stripe has, not only what our table knows of.
    const paid = pair && stripe && (await syncPair(stripe, db, pair));
    if (paid?.status === 'unpaid') {
      // Nothing was paid, so there's no month to end.
      await end(stripe!, paid.id);
      await syncPair(stripe!, db, pair!);
      return json({ subscribed: false });
    }
    if (paid) {
      await stripe!.subscriptions.update(paid.id, {
        cancel_at_period_end: true,
        // Theirs, also when the creator was leaving and stays after all.
        metadata: { leaving: '' },
      });
      await syncPair(stripe!, db, pair!);
      return json({ subscribed: true, endsAtPeriodEnd: true });
    }
    const { error } = await db
      .from('subscriptions')
      .delete()
      .match({ fan_id: fan, creator_id: creatorId });
    return error ? json({ error: error.message }, 500) : json({ subscribed: false });
  }

  // Only by the month. An older app may ask for a year: a no, never something else than it showed.
  if (plan !== 'month')
    return json(
      { error: 'Subscriptions are by the month now. Close Salt and open it again.' },
      400,
    );
  if (!stripe) {
    await noStripe();
    return closed();
  }
  // Already paying, whatever our table says; this also puts the table right.
  const paying = pair && (await syncPair(stripe, db, pair));
  if (paying) {
    // Their card was declined when the free trial ended: another card, not another subscription.
    if (paying.status === 'unpaid')
      return json({ url: await cardPage(stripe, customers, returnUrl, creatorId) });
    if (!paying.cancel_at_period_end) return json({ subscribed: true });
    // They cancelled and changed their mind while it still runs: it goes on, at the price they had, with nothing to pay now.
    const { data: theirs, error } = await db
      .from('profiles')
      .select('leaving_at')
      .eq('id', creatorId)
      .maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (theirs?.leaving_at) return json({ error: 'This creator is leaving Salt' }, 400);
    await stripe.subscriptions.update(paying.id, {
      cancel_at_period_end: false,
      metadata: { leaving: '' },
    });
    await syncPair(stripe, db, pair!);
    return json({ subscribed: true });
  }

  const { data: state, error: off } = await db.rpc('payments_state');
  if (off || state !== 'open') return closed();

  const { data: barred, error: unsure } = await db.rpc('is_barred', { fan, creator: creatorId });
  if (unsure || barred) return json({ error: "You can't subscribe to this creator" }, 400);

  const { data: creator } = await db
    .from('profiles')
    .select('id,name,price_cents,trial_days,fee_percent,fee_until,demo')
    .eq('id', creatorId)
    .maybeSingle();
  // As the fan sees it: a creator who's blocked or suspended isn't there.
  const { data: seen } = await ctx.supabase
    .from('profiles')
    .select('id')
    .eq('id', creatorId)
    .maybeSingle();
  const { count } = await db
    .from('recipes')
    .select('id', { count: 'exact', head: true })
    .match({ creator_id: creatorId, access: 'paid' });
  if (!creator || !seen || !count)
    return json({ error: 'This creator has nothing to subscribe to yet' }, 400);

  const { stripe_account_id: account } = await billing(db, creatorId);
  // Real creators are paid through their connected account. Demo creators have none: on the test copy
  // salt keeps the test payment, on the real one nobody pays them.
  const demo = creator.demo && COPY === 'test';
  if (!demo && !(account && (await canBePaid(account)))) {
    await db.from('profiles').update({ payouts_ready: false }).eq('id', creatorId);
    return json({ error: "This creator can't take payments yet" }, 400);
  }
  const prices = await pricesFor(stripe, db, creator);
  const meta = { fan_id: fan, creator_id: creatorId, ...(from && { recipe_id: from }) };
  // One free trial per fan and creator: anyone who has subscribed before pays from day one.
  const { count: before } = await db
    .from('past_subscriptions')
    .select('fan_id', { count: 'exact', head: true })
    .match({ fan_id: fan, creator_id: creatorId });
  const trial = trialDaysFor(creator.trial_days ?? 0, Boolean(before));
  // Founding creators pay 0% until their date; fee-reset moves their subscriptions to 10% after.
  const fee = effectiveFee(
    creator.fee_percent ?? 10,
    creator.fee_until ?? null,
    new Date().toISOString().slice(0, 10),
  );
  const cents = creator.price_cents;
  const payer = await customerFor(stripe, db, fan, ctx.userClaims?.email);

  // A checkout left open somewhere else could still be paid, beside the new one.
  for await (const open of stripe.checkout.sessions.list({ customer: payer, status: 'open' })) {
    if (open.metadata?.creator_id !== creatorId) continue;
    try {
      await stripe.checkout.sessions.expire(open.id);
    } catch (e) {
      // Paid in this very moment? Then they're in.
      if (await syncPair(stripe, db, { fan, creator: creatorId }))
        return json({ subscribed: true });
      // Being paid right now: a second one would charge them twice.
      await alert(`open-${open.id}`, `A checkout couldn't be closed: ${(e as Error).message}`);
      return json({ error: 'Your payment is on its way. Look again in a minute.' }, 409);
    }
  }

  const { data: often } = await db.rpc('use_up', { person: fan, what: 'checkout' });
  if (often === false)
    return json({ error: 'That’s a lot of tries for one day. Try again tomorrow.' }, 429);

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    // On by default in new Stripe accounts, and can't pass money on to a creator.
    managed_payments: { enabled: false },
    allowed_payment_method_types: WAYS,
    // The price is in dollars, wherever the card is from.
    adaptive_pricing: { enabled: false },
    expires_at: Math.floor(Date.now() / 1000) + OPEN_FOR,
    branding_settings: LOOK,
    customer: payer,
    line_items: [{ price: prices.month, quantity: 1 }],
    // California wants a yes to renewing, apart from paying. Stripe keeps the answer on the session.
    consent_collection: { terms_of_service: 'required' },
    custom_text: { terms_of_service_acceptance: { message: renewalConsent(cents, trial) } },
    client_reference_id: fan,
    metadata: meta,
    subscription_data: termsOf({ meta, trial, fee, cents, account: demo ? null : account }),
    // The app knows by it that they paid, and didn't just close the page.
    success_url: backUrl(
      typeof returnUrl === 'string'
        ? `${returnUrl}${returnUrl.includes('?') ? '&' : '?'}paid=1`
        : returnUrl,
    ),
    cancel_url: backUrl(returnUrl),
  });
  return json({ url: session.url });
}
