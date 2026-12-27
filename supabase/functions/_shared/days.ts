// Days somebody paid for and couldn't watch, while Salt had suspended the creator: back to each subscriber, by the day.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

type Days = { id: number; creator: string; from_at: string; until_at: string | null; why: string };
const seconds = (day: string) => Date.parse(day) / 1000;

/** Which part of a payment covers the lost days, in cents. */
export function partOf(cents: number, start: number, stop: number, from: number, until: number) {
  const lost = Math.min(stop, until) - Math.max(start, from);
  return lost <= 0 ? 0 : Math.min(cents, Math.round((cents * lost) / (stop - start)));
}

/** Asks for one refund for each payment that covers some of these days. */
export async function askForDays(s: Stripe, db: SupabaseClient, days: Days) {
  const from = seconds(days.from_at);
  const until = days.until_at ? seconds(days.until_at) : Infinity;
  for await (const sub of s.subscriptions.list({ status: 'all', limit: 100 })) {
    if (sub.metadata.creator_id !== days.creator) continue;
    for await (const invoice of s.invoices.list({
      ...{ subscription: sub.id, status: 'paid', limit: 100 },
      expand: ['data.payments'],
    })) {
      const period = invoice.lines.data[0]?.period;
      if (!period) continue;
      const cents = partOf(invoice.amount_paid, period.start, period.end, from, until);
      const payment = invoice.payments?.data.find((p) => p.status === 'paid')?.payment
        .payment_intent;
      if (!cents || !payment) continue;
      const { error } = await db.rpc('ask_refund', {
        payment: typeof payment === 'string' ? payment : payment.id,
        ...{ cents, why: `${days.why} (days ${days.id})` },
      });
      if (error) throw error;
    }
  }
  await db.rpc('days_done', { which: days.id });
}
