// What changes at Stripe about the people themselves: a fan's card, a creator's bank account.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { alert } from './alert.ts';
import { escape, frame, line, small } from './email.ts';
import { FROM, SALT_EMAIL } from './notify.ts';
import { isMonthly, MONTHLY } from './payout-needs.ts';
import { LIVE } from './subscriptions.ts';

/** A new card counts for everything they pay, and what was declined is paid with it now. */
export async function cardChanged(
  s: Stripe,
  customer: Stripe.Customer,
  before: { invoice_settings?: unknown } | undefined,
) {
  const card = customer.invoice_settings?.default_payment_method;
  if (!card || !before?.invoice_settings) return;
  for await (const sub of s.subscriptions.list({ customer: customer.id })) {
    if (!LIVE.has(sub.status)) continue;
    // Checkout keeps the first card on the subscription itself.
    if (sub.default_payment_method)
      await s.subscriptions.update(sub.id, { default_payment_method: '' });
    const invoice =
      typeof sub.latest_invoice === 'string' ? sub.latest_invoice : sub.latest_invoice?.id;
    if (sub.status !== 'past_due' || !invoice) continue;
    try {
      await s.invoices.pay(invoice);
    } catch (e) {
      // This card is declined too: Stripe goes on trying, and the app goes on saying so.
      console.warn('new card', (e as { code?: string }).code);
    }
  }
}

/**
 * Stripe's page for a renewal the bank wants a yes to (3-D Secure): the card is fine, so another card wouldn't help.
 * Null when there's none.
 */
export async function toConfirm(s: Stripe, customer: string): Promise<string | null> {
  for await (const sub of s.subscriptions.list({
    ...{ customer, status: 'past_due' },
    expand: ['data.latest_invoice.payments'],
  })) {
    const invoice = sub.latest_invoice as Stripe.Invoice | null;
    for (const { payment } of invoice?.payments?.data ?? []) {
      const id = payment.payment_intent;
      if (!id) continue;
      // Asked for by itself: Stripe opens lists only four levels deep.
      const intent = await s.paymentIntents.retrieve(typeof id === 'string' ? id : id.id);
      const asks =
        intent.status === 'requires_action' ||
        intent.last_payment_error?.code === 'authentication_required';
      if (asks && invoice?.hosted_invoice_url) return invoice.hosted_invoice_url;
    }
  }
  return null;
}

/**
 * How Stripe pays a creator: monthly, and what they owe after a refund or a dispute can come from their bank (the Terms say so since
 * 2026-12-27, "Payouts").
 */
export async function setPayouts(s: Stripe, stripeAccount: string) {
  const theirs = { stripeAccount };
  const { payments } = await s.balanceSettings.retrieve({}, theirs);
  if (isMonthly(payments.payouts?.schedule) && payments.debit_negative_balances) return payments;
  const params = {
    payments: { payouts: { schedule: MONTHLY }, debit_negative_balances: true },
  } as Stripe.BalanceSettingsUpdateParams;
  return (await s.balanceSettings.update(params, theirs)).payments;
}

/** The bank account a creator is paid to, or a payout that didn't get there. */
export async function creatorsAccount(s: Stripe, db: SupabaseClient, event: Stripe.Event) {
  const account = event.account!;
  if (event.type === 'payout.failed') {
    const { id, failure_code: why } = event.data.object;
    await alert(`payout-${id}`, `A creator's payout failed: ${id} to ${account} (${why}).`);
    return;
  }
  if (!event.type.startsWith('account.external_account.')) return;
  const { data: who } = await db
    .from('billing')
    .select('profile_id,profile:profiles!inner(payouts_ready)')
    .eq('stripe_account_id', account)
    .maybeSingle();
  // The first one, while they set payouts up, is no surprise to anybody.
  // deno-lint-ignore no-explicit-any
  if (!who || !([who.profile].flat()[0] as any)?.payouts_ready) return;
  if (event.type === 'account.external_account.deleted') return;
  const { data } = await db.auth.admin.getUserById(who.profile_id as string);
  const key = Deno.env.get('RESEND_API_KEY');
  if (!data.user?.email || !key) return;
  const words = 'Your payouts now go to another bank account.';
  const ours = `Not you? Write to us at once: answer this email, or ${SALT_EMAIL}.`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      ...{ Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      // The same message from Stripe again doesn't write again.
      'Idempotency-Key': event.id,
    },
    body: JSON.stringify({
      ...{ from: FROM, to: [data.user.email], reply_to: SALT_EMAIL, subject: words },
      html: frame(words, [line(words), small(escape(ours))]),
      text: `${words}\n\n${ours}\n`,
    }),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}`);
}
