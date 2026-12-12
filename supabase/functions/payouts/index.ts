// Creator payouts with Stripe Connect (Express accounts, Stripe-hosted onboarding).
// POST { returnUrl } → { ready } when payouts work, else { ready: false, url } to continue onboarding.
// GET → { ready } after checking Stripe again (the app calls this when the creator comes back).
import { withSupabase } from 'npm:@supabase/server';

import { backUrl, billing, json, stripe } from '../_shared/stripe.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (!stripe) return json({ error: 'Payments are not set up yet' }, 503);
    const me = ctx.userClaims?.sub;
    if (!me) return json({ error: 'Sign in first' }, 401);
    const db = ctx.supabaseAdmin;
    const b = await billing(db, me);

    let account = b.stripe_account_id;
    if (!account && req.method === 'POST') {
      const created = await stripe.accounts.create(
        {
          country: 'US',
          email: ctx.userClaims?.email,
          controller: {
            fees: { payer: 'application' },
            losses: { payments: 'application' },
            stripe_dashboard: { type: 'express' },
            requirement_collection: 'stripe',
          },
          capabilities: { transfers: { requested: true } },
          metadata: { profile_id: me },
        },
        { idempotencyKey: `account-${me}` },
      );
      account = created.id;
      await db.from('billing').update({ stripe_account_id: account }).eq('profile_id', me);
    }
    if (!account) return json({ ready: false });

    const ready = (await stripe.accounts.retrieve(account)).capabilities?.transfers === 'active';
    await db.from('profiles').update({ payouts_ready: ready }).eq('id', me);
    if (ready || req.method !== 'POST') return json({ ready });

    const { returnUrl } = await req.json().catch(() => ({}));
    const link = await stripe.accountLinks.create({
      account,
      type: 'account_onboarding',
      refresh_url: backUrl(returnUrl),
      return_url: backUrl(returnUrl),
    });
    return json({ ready: false, url: link.url });
  }),
};
