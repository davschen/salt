// Every night: does our table say what Stripe says? Stripe's list is the truth. What's certain is put right here, and all of
// it is reported. Safe at any time.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { alert } from './alert.ts';
import { applicationFee, effectiveFee } from './pricing.ts';
import { EVENTS } from './settings.ts';
import { arrive } from './web-join.ts';
import { customersOf, end, isEnding, LIVE, syncPair } from './subscriptions.ts';

const DAY = 86_400;
/** Stripe tries a declined card for two weeks. After three nobody is waiting for it. */
const DECLINED = 21 * DAY;
const PAGE = 1000;
const idOf = (thing: string | { id: string } | null | undefined) =>
  typeof thing === 'string' ? thing : (thing?.id ?? null);

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
/** All rows of a query, a thousand at a time. */
async function all(
  ask: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>,
) {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await ask(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

/** What's different between what Stripe has and our row, in words; null when they agree. */
function differs(sub: Stripe.Subscription, row: Row | undefined): string | null {
  if (!row) return 'pays but isn’t in';
  if (row.stripe_subscription_id !== sub.id)
    return `has ${row.stripe_subscription_id} in our table`;
  const item = sub.items.data[0];
  // Ours for a declined one who never paid (`neverPaid`).
  const status = row.status === 'unpaid' ? 'past_due' : row.status;
  if (status !== sub.status) return `is ${sub.status}, our table says ${row.status}`;
  if (row.price_cents !== item.price.unit_amount) return 'has another price in our table';
  if (row.cancel_at_period_end !== isEnding(sub))
    return isEnding(sub) ? 'was cancelled' : 'wasn’t cancelled';
  if (Date.parse(row.current_period_end) !== item.current_period_end * 1000)
    return 'has another end date in our table';
  return null;
}

export async function check(s: Stripe, db: SupabaseClient, now = Math.floor(Date.now() / 1000)) {
  const found: string[] = [];
  const pairs = new Map<string, Stripe.Subscription[]>();
  let subscriptions = 0;
  for await (const sub of s.subscriptions.list({ limit: 100, expand: ['data.latest_invoice'] })) {
    const { fan_id: fan, creator_id: creator, web } = sub.metadata;
    if (web && !fan && LIVE.has(sub.status) && now - sub.created > 3600) {
      // Paid on the web, and no message about it came.
      try {
        const said = await arrive(s, db, sub);
        found.push(`${sub.id}: paid on the web and never arrived, put right (${said?.verdict})`);
      } catch (e) {
        found.push(`${sub.id}: paid on the web and never arrived`);
        await alert(
          `web-${sub.id}`,
          `${sub.id} was paid on the web and has nobody: ${String((e as Error).message)
            .split('\n')[0]
            .slice(0, 200)}`,
        );
      }
      continue;
    }
    if (!fan || !creator || !LIVE.has(sub.status)) continue;
    subscriptions++;
    const invoice = sub.latest_invoice as Stripe.Invoice | null;
    if (sub.status === 'past_due' && invoice && now - invoice.created > DECLINED) {
      await end(s, sub.id);
      found.push(`${sub.id}: declined for more than 21 days, ended`);
    }
    const key = `${fan} ${creator}`;
    pairs.set(key, [...(pairs.get(key) ?? []), sub]);
  }

  const rows = await all((from, to) =>
    db
      .from('subscriptions')
      .select('*')
      .eq('sample', false)
      .order('fan_id')
      .order('creator_id')
      .range(from, to),
  );
  const table = new Map(rows.map((r) => [`${r.fan_id} ${r.creator_id}`, r]));
  const creators = new Map(
    (
      await all((from, to) =>
        db
          .from('profiles')
          .select('id,fee_percent,fee_until,leaving_at')
          .order('id')
          .range(from, to),
      )
    ).map((c) => [c.id, c]),
  );
  const accounts = new Map(
    (
      await all((from, to) => db.from('billing').select('*').order('profile_id').range(from, to))
    ).map((b) => [b.profile_id, b]),
  );
  const today = new Date(now * 1000).toISOString().slice(0, 10);

  for (const [key, subs] of pairs) {
    const [fan, creator] = key.split(' ');
    const sub = subs[0];
    const wrong =
      subs.length > 1 ? `is one of ${subs.length} for the same pair` : differs(sub, table.get(key));
    try {
      if (wrong || sub.status === 'past_due')
        await syncPair(s, db, { fan, creator, customer: idOf(sub.customer)! });
      if (wrong) found.push(`${sub.id}: ${wrong}, put right`);

      const { fee_percent, fee_until, leaving_at } = creators.get(creator) ?? {};
      if (leaving_at && !isEnding(sub)) {
        await s.subscriptions.update(sub.id, {
          cancel_at_period_end: true,
          metadata: { leaving: 'yes' },
        });
        found.push(`${sub.id}: would have renewed, and the creator is leaving; stopped`);
      }
      const theirs = idOf(sub.transfer_data?.destination);
      const account = accounts.get(creator)?.stripe_account_id ?? null;
      const cents = sub.items.data[0].price.unit_amount ?? 0;
      if (theirs !== account && creators.has(creator)) {
        // Not put right by itself: money would go somewhere else.
        found.push(
          `${sub.id}: pays ${theirs ?? 'nobody'}, and the creator's account is ${account}`,
        );
        await alert(
          `account-${sub.id}`,
          `${sub.id} pays ${theirs ?? 'nobody'}, but the creator's account is ${account ?? 'none'}. Look before the next payment.`,
        );
      } else if (account && theirs) {
        const fee = applicationFee(
          effectiveFee(fee_percent ?? 10, fee_until ?? null, today),
          cents,
        );
        if (sub.application_fee_percent !== fee) {
          await s.subscriptions.update(sub.id, { application_fee_percent: fee });
          found.push(`${sub.id}: Salt's fee was ${sub.application_fee_percent}%, now ${fee}%`);
        }
      }
    } catch (e) {
      // A message about the same payment is at it in this moment, and does the same.
      if ((e as { code?: string }).code === 'idempotency_key_in_use') continue;
      const why = String((e as Error).message)
        .split('\n')[0]
        .slice(0, 200);
      found.push(`${sub.id}: ${wrong ?? 'checked'}, but it failed: ${why}`);
      await alert(`check-${sub.id}`, `The nightly check couldn't put ${sub.id} right: ${why}`);
    }
  }

  // In our table, and nobody pays.
  for (const [key, row] of table) {
    if (pairs.has(key)) continue;
    if (!(await customersOf(db, row.fan_id)).length) {
      found.push(`${row.stripe_subscription_id}: in our table without a customer`);
      await alert(
        `row-${row.stripe_subscription_id}`,
        `${row.stripe_subscription_id} is in our table, but its fan has no customer at Stripe.`,
      );
      continue;
    }
    // Stripe's list leaves out people on a test clock: asked for by name, they're there.
    if (!(await syncPair(s, db, { fan: row.fan_id, creator: row.creator_id })))
      found.push(`${row.stripe_subscription_id}: in, but nobody pays; taken out`);
  }

  await messages(s, db, now, found);
  await creatorsPaid(s, db, accounts, now, found);

  const { available, pending } = await s.balance.retrieve();
  const cents = [...available, ...pending].reduce(
    (sum, b) => sum + (b.currency === 'usd' ? b.amount : 0),
    0,
  );
  if (cents < 0) {
    found.push(`Salt's balance at Stripe is $${cents / 100}`);
    await alert(
      'balance',
      `Salt's balance at Stripe is $${cents / 100}. Refunds fail until there's money in it.`,
    );
  }
  return { subscriptions, found };
}

/** Messages Stripe sent in the last two days that we never wrote down. An hour old at least: it tries again. */
async function messages(s: Stripe, db: SupabaseClient, now: number, found: string[]) {
  const ids: string[] = [];
  const created = { gte: now - 2 * DAY, lte: now - 3600 };
  for await (const e of s.events.list({ types: EVENTS, created, limit: 100 })) {
    ids.push(e.id);
    if (ids.length === 5000) break;
  }
  const { data, error } = await db.rpc('never_came', { ids });
  if (error) throw error;
  const lost = (data ?? []) as string[];
  if (!lost.length) return;
  found.push(`${lost.length} of ${ids.length} messages from Stripe never arrived`);
  await alert(
    'messages',
    `${lost.length} of ${ids.length} messages from Stripe in two days never arrived or failed. The first: ${lost[0]}. The check has put right what they were about.`,
  );
}

/** Creators who could be paid until now: can they still, and did their last payouts arrive? */
async function creatorsPaid(
  s: Stripe,
  db: SupabaseClient,
  accounts: Map<string, Row>,
  now: number,
  found: string[],
) {
  const ready = await all((from, to) =>
    db.from('profiles').select('id').eq('payouts_ready', true).order('id').range(from, to),
  );
  for (const { id } of ready) {
    const account = accounts.get(id)?.stripe_account_id;
    if (!account) continue;
    try {
      const { configuration } = await s.v2.core.accounts.retrieve(account, {
        include: ['configuration.recipient'],
      });
      const status =
        configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
      if (status !== 'active') {
        await db.from('profiles').update({ payouts_ready: false }).eq('id', id);
        found.push(`${account}: Stripe has stopped this creator (${status})`);
        await alert(
          `stopped-${account}`,
          `Stripe has stopped paying ${account} (${status}). Nobody new can subscribe to them.`,
        );
      }
      const { data } = await s.payouts.list(
        { created: { gte: now - 40 * DAY }, status: 'failed', limit: 10 },
        { stripeAccount: account },
      );
      for (const p of data) {
        found.push(`${account}: payout ${p.id} failed`);
        await alert(
          `payout-${p.id}`,
          `A creator's payout failed: ${p.id} to ${account} (${p.failure_code}).`,
        );
      }
    } catch (e) {
      found.push(`${account}: couldn't be checked: ${String((e as Error).message).slice(0, 120)}`);
    }
  }
}
