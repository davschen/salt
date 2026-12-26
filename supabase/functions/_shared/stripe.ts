// Stripe helpers shared by the payment functions. Sandbox or live is decided by STRIPE_SECRET_KEY.
import Stripe from 'npm:stripe@23';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

const key = Deno.env.get('STRIPE_SECRET_KEY');
export const stripe = key ? new Stripe(key, { httpClient: Stripe.createFetchHttpClient() }) : null;

export const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Where Stripe's pages send people back: our `back` function, which reopens the app. */
export function backUrl(to: unknown) {
  const base = `${Deno.env.get('SUPABASE_URL')}/functions/v1/back`;
  return typeof to === 'string' && to ? `${base}?to=${encodeURIComponent(to)}` : base;
}

type Billing = {
  profile_id: string;
  stripe_customer_id: string | null;
  stripe_account_id: string | null;
  stripe_product_id: string | null;
  price_cents: number | null;
  stripe_price_month: string | null;
};

export async function billing(db: SupabaseClient, profileId: string): Promise<Billing> {
  const { data } = await db.from('billing').select('*').eq('profile_id', profileId).maybeSingle();
  if (data) return data as Billing;
  const row = { profile_id: profileId };
  await db.from('billing').upsert(row, { onConflict: 'profile_id', ignoreDuplicates: true });
  return {
    ...row,
    stripe_customer_id: null,
    stripe_account_id: null,
    stripe_product_id: null,
    price_cents: null,
    stripe_price_month: null,
  };
}

/** The fan's Stripe customer, made once. */
export async function customerFor(s: Stripe, db: SupabaseClient, fanId: string, email?: string) {
  const b = await billing(db, fanId);
  if (b.stripe_customer_id) return b.stripe_customer_id;
  const customer = await s.customers.create(
    { email, metadata: { profile_id: fanId } },
    { idempotencyKey: `customer-${fanId}` },
  );
  await db.from('billing').update({ stripe_customer_id: customer.id }).eq('profile_id', fanId);
  return customer.id;
}

/** The creator's product and its price by the month; remade when the creator changes it. */
export async function pricesFor(
  s: Stripe,
  db: SupabaseClient,
  creator: { id: string; name: string; price_cents: number },
) {
  const b = await billing(db, creator.id);
  if (b.stripe_price_month && b.price_cents === creator.price_cents) {
    return { month: b.stripe_price_month, account: b.stripe_account_id };
  }
  const product =
    b.stripe_product_id ??
    (
      await s.products.create(
        { name: `${creator.name} on Salt`, metadata: { creator_id: creator.id } },
        { idempotencyKey: `product-${creator.id}` },
      )
    ).id;
  const month = await s.prices.create(
    {
      product,
      currency: 'usd',
      unit_amount: creator.price_cents,
      recurring: { interval: 'month' },
      metadata: { creator_id: creator.id },
    },
    { idempotencyKey: `price-${creator.id}-month-${creator.price_cents}` },
  );
  await db
    .from('billing')
    .update({
      stripe_product_id: product,
      price_cents: creator.price_cents,
      stripe_price_month: month.id,
    })
    .eq('profile_id', creator.id);
  return { month: month.id, account: b.stripe_account_id };
}

const KEEPS_ACCESS = new Set(['active', 'trialing', 'past_due']);

/** Copies a subscription's current state from Stripe into our table (fresh, never from the event). */
export async function syncSubscription(s: Stripe, db: SupabaseClient, id: string) {
  const sub = await s.subscriptions.retrieve(id);
  const fan = sub.metadata.fan_id;
  const creator = sub.metadata.creator_id;
  if (!fan || !creator) return;
  // Blocked while they were paying (the checkout was still open): it ends here.
  const { count: blocked } = await db
    .from('blocks')
    .select('blocker_id', { count: 'exact', head: true })
    .in('blocker_id', [fan, creator])
    .in('blocked_id', [fan, creator]);
  if (blocked && KEEPS_ACCESS.has(sub.status)) await s.subscriptions.cancel(id);
  if (blocked || !KEEPS_ACCESS.has(sub.status)) {
    await db.from('subscriptions').delete().eq('stripe_subscription_id', sub.id);
    return;
  }
  const item = sub.items.data[0];
  // deno-lint-ignore no-explicit-any
  const end = (item as any)?.current_period_end ?? (sub as any).current_period_end;
  const { error } = await db.from('subscriptions').upsert(
    {
      fan_id: fan,
      creator_id: creator,
      plan: 'month',
      price_cents: item?.price.unit_amount ?? null,
      sample: false,
      stripe_subscription_id: sub.id,
      status: sub.status,
      current_period_end: end ? new Date(end * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end,
      from_recipe: sub.metadata.recipe_id ?? null,
    },
    { onConflict: 'fan_id,creator_id' },
  );
  if (error) throw error;
  // Remembered after the subscription ends, so the creator's free trial is given once.
  await db
    .from('past_subscriptions')
    .upsert(
      { fan_id: fan, creator_id: creator },
      { onConflict: 'fan_id,creator_id', ignoreDuplicates: true },
    );
  await db
    .from('follows')
    .upsert(
      { follower_id: fan, creator_id: creator },
      { onConflict: 'follower_id,creator_id', ignoreDuplicates: true },
    );
}
