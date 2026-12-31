// Everything about Stripe that its API can set, in one place (docs/settings.md, "Stripe, set by us through its API"). The
// server puts it on whatever account its key belongs to; a second time changes nothing.
import Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

const HOOK = `${Deno.env.get('SUPABASE_URL')}/functions/v1/stripe-webhook`;
type Event = Stripe.WebhookEndpointCreateParams.EnabledEvent;

/** What Stripe tells us about payments. */
export const EVENTS: Event[] = [
  ...(['checkout.session.completed', 'customer.updated'] as const),
  ...(['customer.subscription.created', 'customer.subscription.updated'] as const),
  ...(['customer.subscription.deleted', 'invoice.paid', 'invoice.payment_failed'] as const),
  ...(['charge.refunded', 'charge.dispute.created', 'charge.dispute.funds_withdrawn'] as const),
  ...(['charge.dispute.funds_reinstated', 'charge.dispute.closed'] as const),
];
/** And about creators' own accounts, at an address of their own. */
const CREATORS: Event[] = [
  ...(['payout.failed', 'account.external_account.created'] as const),
  ...(['account.external_account.updated', 'account.external_account.deleted'] as const),
];
const HOOKS = [
  { name: 'stripe_webhook', url: HOOK, events: EVENTS, connect: false },
  { name: 'stripe_webhook_creators', url: `${HOOK}?creators`, events: CREATORS, connect: true },
];

/** What proves a message is from Stripe: ours, or the one typed in by hand before the server made its own. */
export async function hookSecrets(db: SupabaseClient): Promise<string[]> {
  const { data } = await db.rpc('stripe_secrets');
  const typed = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  return [...Object.values((data ?? {}) as Record<string, string>), ...(typed ? [typed] : [])];
}

/**
 * Stripe's page to change a card. From the app only that and the invoices: cancelling is in Salt. From the web (`cancels`) also
 * cancelling, at the end of the month. Each made once.
 */
export async function portal(s: Stripe, cancels = false): Promise<string> {
  const salt = cancels ? 'web' : 'card';
  const features = {
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    customer_update: { enabled: false },
    subscription_cancel: cancels
      ? { enabled: true, mode: 'at_period_end' as const }
      : { enabled: false },
    subscription_update: { enabled: false },
  };
  for await (const c of s.billingPortal.configurations.list({ active: true, limit: 100 }))
    if (c.metadata?.salt === salt) return c.id;
  return (
    await s.billingPortal.configurations.create(
      { features, metadata: { salt }, business_profile: { headline: 'Salt' } },
      { idempotencyKey: `portal-${salt}-${new Date().toISOString().slice(0, 13)}` },
    )
  ).id;
}

/** Sets Stripe up, and says what it changed and what only the owner can still do. */
export async function setUp(s: Stripe, db: SupabaseClient) {
  const changed: string[] = [];
  const missing: string[] = [];

  const { data: kept, error } = await db.rpc('stripe_secrets');
  if (error) throw error;
  const endpoints: Stripe.WebhookEndpoint[] = [];
  for await (const e of s.webhookEndpoints.list({ limit: 100 })) endpoints.push(e);
  for (const { name, url, events, connect } of HOOKS) {
    const [there, ...more] = endpoints.filter((e) => e.url === url);
    // Its secret is told once, when it's made. One whose secret nobody has is no use.
    const known = kept?.[name] || (!connect && Deno.env.get('STRIPE_WEBHOOK_SECRET'));
    if (there && known) {
      const same = [...there.enabled_events].sort().join() === [...events].sort().join();
      if (!same || there.status !== 'enabled') {
        await s.webhookEndpoints.update(there.id, { enabled_events: events, disabled: false });
        changed.push(`${name}: hears about ${events.length} kinds of messages now`);
      }
      continue;
    }
    const made = await s.webhookEndpoints.create({
      ...{
        url,
        enabled_events: events,
        connect,
        description: `Salt, made by the server (${name})`,
      },
      // The version this code was written for, also when the account moves on.
      api_version: Stripe.API_VERSION as Stripe.WebhookEndpointCreateParams.ApiVersion,
    });
    const { error: unkept } = await db.rpc('keep_stripe_secret', {
      ...{ called: name, secret: made.secret },
    });
    if (unkept) {
      await s.webhookEndpoints.del(made.id);
      throw unkept;
    }
    for (const old of [there, ...more]) if (old) await s.webhookEndpoints.del(old.id);
    changed.push(`${name}: made`);
  }

  const before = new Set<string>();
  for await (const c of s.billingPortal.configurations.list({ active: true })) before.add(c.id);
  if (!before.has(await portal(s))) changed.push('The page to change a card: made');
  if (!before.has(await portal(s, true))) changed.push('The page to cancel on the web: made');

  // Salt's own money: once a week, and $100 always stays there for refunds.
  const { payments } = await s.balanceSettings.retrieve();
  const { schedule, minimum_balance_by_currency: least } = payments.payouts ?? {};
  if (schedule?.interval !== 'weekly' || least?.usd !== 10_000) {
    await s.balanceSettings.update({
      payments: {
        payouts: {
          schedule: { interval: 'weekly', weekly_payout_days: ['monday'] },
          minimum_balance_by_currency: { usd: 10_000 },
        },
      },
    });
    changed.push('Salt’s own payouts: weekly, and $100 stays');
  }

  // What only the dashboard has.
  const me = await s.accounts.retrieve();
  const need = (ok: unknown, what: string) => ok || missing.push(what);
  need(me.charges_enabled, 'Stripe doesn’t let this account take payments yet');
  need(me.payouts_enabled, 'Stripe doesn’t let this account pay out yet');
  need(me.settings?.payments?.statement_descriptor === 'COOKWITHSALT', 'Statement: COOKWITHSALT');
  need(
    me.settings?.card_payments?.statement_descriptor_prefix === 'SALT',
    'Statement, short form: SALT',
  );
  need(me.business_profile?.support_email, 'Public details: support email');
  need(me.business_profile?.support_phone, 'Public details: support phone');
  need(me.business_profile?.url, 'Public details: website');
  // Checkout only opens with the yes to renewing when the Terms address is there.
  try {
    const trial = await s.checkout.sessions.create({
      ...{ mode: 'payment', success_url: HOOK, managed_payments: { enabled: false } },
      line_items: [
        {
          quantity: 1,
          price_data: { currency: 'usd', unit_amount: 700, product_data: { name: 'A try' } },
        },
      ],
      consent_collection: { terms_of_service: 'required' },
    });
    await s.checkout.sessions.expire(trial.id);
  } catch (e) {
    missing.push(
      `Public details: Terms address (${String((e as Error).message)
        .split('\n')[0]
        .slice(0, 160)})`,
    );
  }
  return { changed, missing };
}
