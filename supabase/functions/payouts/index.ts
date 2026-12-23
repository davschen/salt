// Creator payouts with Stripe Connect (Accounts v2: Express dashboard, Stripe-hosted onboarding).
// salt collects the payments and passes the creator's share on, so an account only has to receive
// transfers (a "recipient").
// POST { returnUrl } → { ready } when payouts work, else { ready: false, url } to continue onboarding.
// POST { embed: true } → { ready, secret, key } for Stripe's onboarding inside the app: a session for
//   this once, never kept or logged, and salt's publishable key (null until it's set).
// GET → { ready } after checking Stripe again (the app calls this when the creator comes back).
import { withSupabase } from 'npm:@supabase/server';

import { backUrl, billing, json, stripe } from '../_shared/stripe.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (!stripe) return json({ error: 'Payments are not set up yet' }, 503);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    const db = ctx.supabaseAdmin;
    try {
      const b = await billing(db, me);
      let account = b.stripe_account_id;
      if (!account && req.method === 'POST') {
        const { data: who } = await db.from('profiles').select('name').eq('id', me).maybeSingle();
        const created = await stripe.v2.core.accounts.create(
          {
            contact_email: ctx.userClaims?.email,
            display_name: who?.name || undefined,
            dashboard: 'express',
            // What we know already, so there's less to type.
            identity: {
              ...{ country: 'us', entity_type: 'individual' },
              individual: { email: ctx.userClaims?.email },
            },
            defaults: {
              // Stripe asks for a website or this: few creators have one.
              profile: { product_description: 'Recipe videos on salt' },
              responsibilities: { fees_collector: 'application', losses_collector: 'application' },
            },
            configuration: {
              recipient: {
                capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
              },
            },
            metadata: { profile_id: me },
          },
          { idempotencyKey: `account-v2-${me}` },
        );
        account = created.id;
        const { error } = await db
          .from('billing')
          .update({ stripe_account_id: account })
          .eq('profile_id', me);
        if (error) throw error;
      }
      if (!account) return json({ ready: false });

      const now = await stripe.v2.core.accounts.retrieve(account, {
        include: ['configuration.recipient'],
      });
      const can = now.configuration?.recipient?.capabilities?.stripe_balance;
      const ready = can?.stripe_transfers?.status === 'active';
      await db.from('profiles').update({ payouts_ready: ready }).eq('id', me);
      if (ready || req.method !== 'POST') return json({ ready });

      const { returnUrl, embed } = await req.json().catch(() => ({}));
      if (embed) {
        const key = Deno.env.get('STRIPE_PUBLISHABLE_KEY') ?? null;
        if (!key) return json({ ready, secret: null, key });
        const session = await stripe.accountSessions.create({
          account,
          components: { account_onboarding: { enabled: true } },
        });
        return json({ ready, secret: session.client_secret, key });
      }
      const link = await stripe.v2.core.accountLinks.create({
        account,
        use_case: {
          type: 'account_onboarding',
          account_onboarding: {
            refresh_url: backUrl(returnUrl),
            return_url: backUrl(returnUrl),
          },
        },
      });
      return json({ ready: false, url: link.url });
    } catch (e) {
      // Only Stripe's first line: the rest can repeat what was sent.
      const why = String((e as Error).message)
        .split('\n')[0]
        .slice(0, 300);
      console.error('payouts', why);
      await db
        .from('client_logs')
        .insert({ user_id: me, kind: 'error', area: 'payouts', message: why });
      return json({ error: 'Stripe didn’t answer. Try again in a moment.' }, 502);
    }
  }),
};
