// Subscribing, done on the server so the app can't grant itself access.
// POST { creatorId, plan: 'month', returnUrl, recipeId? (the one they came from) } → { url } of Stripe Checkout to open
//   (with the creator's free trial for fans who haven't subscribed to them before),
//   or, while STRIPE_SECRET_KEY isn't set, grants a free sample subscription → { subscribed }.
// DELETE { creatorId } → cancels: at the end of the paid period with Stripe, at once for samples.
// Access itself is written by stripe-webhook from Stripe's events.
import { withSupabase } from 'npm:@supabase/server';

import {
  backUrl,
  customerFor,
  json,
  pricesFor,
  stripe,
  syncSubscription,
} from '../_shared/stripe.ts';
import { applicationFee, effectiveFee, trialDaysFor } from '../_shared/pricing.ts';
import { renewalConsent } from '../_shared/renewals.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST' && req.method !== 'DELETE')
      return json({ error: 'Method not allowed' }, 405);
    const fan = ctx.userClaims?.id;
    const { creatorId, plan, returnUrl, recipeId } = await req.json().catch(() => ({}));
    if (!fan || typeof creatorId !== 'string') return json({ error: 'creatorId is required' }, 400);
    if (creatorId === fan) return json({ error: "You can't subscribe to yourself" }, 400);
    const db = ctx.supabaseAdmin;
    // The database checks it's this creator's.
    const from =
      typeof recipeId === 'string' && /^[0-9a-f-]{36}$/i.test(recipeId) ? recipeId : null;

    const { data: current } = await db
      .from('subscriptions')
      .select('stripe_subscription_id')
      .match({ fan_id: fan, creator_id: creatorId })
      .maybeSingle();

    if (req.method === 'DELETE') {
      if (current?.stripe_subscription_id && stripe) {
        await stripe.subscriptions.update(current.stripe_subscription_id, {
          cancel_at_period_end: true,
        });
        await syncSubscription(stripe, db, current.stripe_subscription_id);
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
    if (current) return json({ subscribed: true });

    const { data: creator } = await db
      .from('profiles')
      .select('id,name,price_cents,trial_days,fee_percent,fee_until,payouts_ready,demo')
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

    if (!stripe) {
      const { error } = await db
        .from('subscriptions')
        .insert({ fan_id: fan, creator_id: creatorId, plan, sample: true, from_recipe: from });
      if (error) return json({ error: error.message }, 500);
      await db
        .from('past_subscriptions')
        .upsert(
          { fan_id: fan, creator_id: creatorId },
          { onConflict: 'fan_id,creator_id', ignoreDuplicates: true },
        );
      await db
        .from('follows')
        .upsert(
          { follower_id: fan, creator_id: creatorId },
          { onConflict: 'follower_id,creator_id', ignoreDuplicates: true },
        );
      return json({ subscribed: true });
    }

    const prices = await pricesFor(stripe, db, creator);
    // Real creators are paid through their connected account. Demo creators have none: in the
    // sandbox, salt keeps the test payment.
    if (!prices.account && !creator.demo)
      return json({ error: "This creator can't take payments yet" }, 400);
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
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      // On by default in new Stripe accounts, and can't pass money on to a creator.
      managed_payments: { enabled: false },
      customer: await customerFor(stripe, db, fan, ctx.userClaims?.email),
      line_items: [{ price: prices.month, quantity: 1 }],
      // California wants a yes to renewing, apart from paying. Stripe keeps the answer on the session.
      consent_collection: { terms_of_service: 'required' },
      custom_text: {
        terms_of_service_acceptance: { message: renewalConsent(cents, trial) },
      },
      client_reference_id: fan,
      metadata: meta,
      subscription_data: {
        metadata: meta,
        ...(trial ? { trial_period_days: trial } : {}),
        ...(prices.account
          ? {
              application_fee_percent: applicationFee(fee, cents),
              transfer_data: { destination: prices.account },
            }
          : {}),
      },
      success_url: backUrl(returnUrl),
      cancel_url: backUrl(returnUrl),
    });
    return json({ url: session.url });
  }),
};
