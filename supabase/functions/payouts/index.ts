// Creator payouts with Stripe Connect (Accounts v2, with no Stripe dashboard: Stripe's own form, shown in
// salt, collects what it needs).
// salt collects the payments and passes the creator's share on, so an account only has to receive
// transfers (a "recipient").
// POST { returnUrl } → { ready } when payouts work, else { ready: false, url } to continue onboarding.
// POST { embed: true } → { ready, secret, key } for Stripe's onboarding inside the app: a session for
//   this once, never kept or logged, and salt's publishable key (null until it's set).
// POST { embed: true, manage: true } → the same, for their payouts and their bank account. 401 { code: true } when they
//   haven't typed a sign-in code in the last ten minutes (ASK_CODE).
// GET → { ready, missing, next } after checking Stripe again (the app calls this when the creator comes
//   back). `missing`: what Stripe still needs, in plain words; none while Stripe is checking. `next`: the day
//   of their next payout, null until payouts work.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { BANK, isMonthly, missingFrom, MONTHLY, nextPayout } from '../_shared/payout-needs.ts';
import { backUrl, billing, json, noStripe, stripe } from '../_shared/stripe.ts';

/** salt's publishable key, if it goes with the secret one: both for the sandbox, or both live. */
function publishable(): string | null {
  const key = (Deno.env.get('STRIPE_PUBLISHABLE_KEY') ?? '').trim();
  const mode = Deno.env.get('STRIPE_SECRET_KEY')?.split('_')[1];
  if (key.startsWith(`pk_${mode}_`)) return key;
  console.error('payouts: STRIPE_PUBLISHABLE_KEY', key ? 'isn’t for the same mode' : 'is missing');
  return null;
}

/**
 * Whether changing the bank asks for a new sign-in code first: whoever holds an unlocked phone could send the money
 * somewhere else. On together with the app that asks for it (frontend turns it on in that commit).
 */
const ASK_CODE = false;
const FRESH = 10 * 60;
/** When they last typed a code, from the token `withSupabase` has already checked. */
function typedAt(req: Request): number {
  try {
    const part = (req.headers.get('Authorization') ?? '').split('.')[1];
    const { amr } = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return Math.max(0, ...amr.map((a: { timestamp?: number }) => a.timestamp ?? 0));
  } catch {
    return 0;
  }
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (!stripe) return noStripe();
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
            // No Stripe login: they sign up and look after it inside salt.
            dashboard: 'none',
            // What we know already, so there's less to type.
            identity: {
              ...{ country: 'us', entity_type: 'individual' },
              individual: { email: ctx.userClaims?.email },
            },
            defaults: {
              // Stripe asks for a website or this: few creators have one.
              profile: { product_description: 'Recipe videos on Salt' },
              responsibilities: { fees_collector: 'application', losses_collector: 'application' },
            },
            configuration: {
              recipient: {
                capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
              },
            },
            metadata: { profile_id: me },
          },
          // Two taps make one account. For ten minutes: Stripe refuses a key with other details.
          { idempotencyKey: `account-${me}-${Math.floor(Date.now() / 600_000)}` },
        );
        account = created.id;
        const { error } = await db
          .from('billing')
          .update({ stripe_account_id: account })
          .eq('profile_id', me);
        if (error) throw error;
      }
      if (!account) return json({ ready: false, missing: [] });

      // Once a month, for accounts from before too. It isn't in the way of anything: if it fails, next time.
      let monthly = false;
      try {
        const theirs = { stripeAccount: account };
        const { payments } = await stripe.balanceSettings.retrieve({}, theirs);
        monthly = isMonthly(payments.payouts?.schedule);
        if (!monthly) {
          await stripe.balanceSettings.update(
            { payments: { payouts: { schedule: MONTHLY } } },
            theirs,
          );
          monthly = true;
        }
      } catch (e) {
        const why = String((e as Error).message)
          .split('\n')[0]
          .slice(0, 300);
        console.error('payouts: schedule', why);
        await db
          .from('client_logs')
          .insert({ user_id: me, kind: 'error', area: 'payout-schedule', message: why });
      }

      const now = await stripe.v2.core.accounts.retrieve(account, {
        include: ['configuration.recipient', 'requirements', 'defaults'],
      });
      const can = now.configuration?.recipient?.capabilities?.stripe_balance;
      const missing = missingFrom(now.requirements?.entries);
      // Stripe takes money for them without a bank account, but it would stay there.
      const ready = can?.stripe_transfers?.status === 'active' && !missing.includes(BANK);
      await db.from('profiles').update({ payouts_ready: ready }).eq('id', me);
      const next = ready && monthly ? nextPayout(new Date()) : null;
      if (req.method !== 'POST') return json({ ready, missing, next });

      const { returnUrl, embed, manage } = await req.json().catch(() => ({}));
      if (ASK_CODE && manage && Date.now() / 1000 - typedAt(req) > FRESH)
        return json({ error: 'A new code first', code: true }, 401);
      if (!manage && ready && !missing.length) return json({ ready, missing });
      if (embed) {
        const key = publishable();
        if (!key) return json({ ready, secret: null, key });
        // Accounts made before 2026-12-24 have a Stripe login, and Stripe insists on it.
        const ours = now.defaults?.responsibilities?.requirements_collector === 'application';
        const features = {
          disable_stripe_user_authentication: ours,
          external_account_collection: true,
        };
        const session = await stripe.accountSessions.create({
          account,
          components: manage
            ? {
                payouts: {
                  enabled: true,
                  features: {
                    ...{ ...features, edit_payout_schedule: false },
                    ...{ instant_payouts: false, standard_payouts: false },
                  },
                },
              }
            : { account_onboarding: { enabled: true, features } },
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
