// Stripe helpers shared by the payment functions.
import Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { alert } from './alert.ts';
import { onStatement } from './checkout.ts';
import { copyOf, keyProblem } from './copy.ts';

/** Which copy of Salt this is: `test`, `real`, or null when nobody said (SALT_COPY, docs/settings.md). */
export const COPY = copyOf(Deno.env.get('SALT_COPY'));
const key = (Deno.env.get('STRIPE_SECRET_KEY') ?? '').trim();
/** Why no money can move here: the key is missing, or it's for the other kind of copy. */
const problem = keyProblem(COPY, key);
/** Null when `problem`: then nothing is given away, and nothing that has to end at Stripe is let go. */
export const stripe = problem
  ? null
  : new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
if (problem) console.error('stripe:', problem);

/** Tells the owner, for a function that needed Stripe and couldn't. */
export const noStripe = async () => {
  await alert('stripe-key', `No payments: ${problem}.`);
  return json({ error: 'Payments are off' }, 503);
};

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
  const { data, error } = await db
    .from('billing')
    .select('*')
    .eq('profile_id', profileId)
    .maybeSingle();
  // Not "nobody": a second customer for the same person would hide what the first one pays.
  if (error) throw error;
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
  const { error } = await db
    .from('billing')
    .update({ stripe_customer_id: customer.id })
    .eq('profile_id', fanId);
  if (error) throw error;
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
  const sold = {
    name: `${creator.name} on Salt`,
    statement_descriptor: onStatement(creator.name),
    metadata: { creator_id: creator.id },
  };
  const product =
    b.stripe_product_id ??
    (await s.products.create(sold, { idempotencyKey: `product-${creator.id}-${sold.name}` })).id;
  // With a new price, the name they have now.
  if (b.stripe_product_id) await s.products.update(product, sold);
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
