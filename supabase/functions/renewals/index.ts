// Run every morning by pg_cron (migration renewal_reminders): emails subscribers that their
// subscription renews by itself, what it costs and how to cancel (_shared/renewals.ts says who and
// when). Stripe can remind too, but with one setting for all: monthly subscribers would hear it
// every month. Safe to call any time: each reminder is claimed before it's sent.
// Only emails with a live Stripe key, a Resend key and CONTACT_EMAIL (the law asks for one). Until
// then it only logs how many are due.
import { admin as db } from '../_shared/admin.ts';
import { reminderDue, renewalEmail } from '../_shared/renewals.ts';
import { backUrl, json, stripe, syncSubscription, YEAR_IN_MONTHS } from '../_shared/stripe.ts';

const RESEND = Deno.env.get('RESEND_API_KEY');
const FROM = Deno.env.get('RESEND_FROM') ?? 'salt <onboarding@resend.dev>';
const CONTACT = Deno.env.get('CONTACT_EMAIL');
const LIVE = /^[a-z]+_live_/.test(Deno.env.get('STRIPE_SECRET_KEY') ?? '');

const FIELDS =
  'fan_id,creator_id,plan,sample,price_cents,started_at,current_period_end,cancel_at_period_end,reminded_at,stripe_subscription_id,creator:profiles!creator_id(name,price_cents)';
const PAGE = 1000;

export default {
  async fetch() {
    const now = Date.now();
    // deno-lint-ignore no-explicit-any
    const due: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from('subscriptions')
        .select(FIELDS)
        .eq('sample', false)
        .order('fan_id')
        .order('creator_id')
        .range(from, from + PAGE - 1);
      if (error) return json({ error: error.message }, 500);
      due.push(...data.filter((s) => reminderDue(s, now)));
      if (data.length < PAGE) break;
    }
    if (!LIVE || !RESEND || !CONTACT || !stripe) {
      if (due.length) console.log(`renewals: ${due.length} due, not sent (not live yet)`);
      return json({ due: due.length, sent: 0 });
    }

    let sent = 0;
    for (const { fan_id, creator_id, stripe_subscription_id: id } of due) {
      const row = { fan_id, creator_id };
      try {
        // The price, the date and whether it's ending, as Stripe has them now.
        await syncSubscription(stripe, db, id);
        const { data: s } = await db.from('subscriptions').select(FIELDS).match(row).maybeSingle();
        if (!s || !reminderDue(s, now)) continue;
        const to = (await db.auth.admin.getUserById(fan_id)).data.user?.email;
        if (!to) throw new Error('no address');

        let claim = db
          .from('subscriptions')
          .update({ reminded_at: new Date(now).toISOString() })
          .match(row);
        claim = s.reminded_at
          ? claim.eq('reminded_at', s.reminded_at)
          : claim.is('reminded_at', null);
        const { data: mine, error } = await claim.select('fan_id');
        if (error) throw error;
        if (!mine.length) continue;

        // deno-lint-ignore no-explicit-any
        const creator = [s.creator as any].flat()[0];
        const mail = renewalEmail({
          creator: creator.name || 'a creator',
          plan: s.plan,
          cents: s.price_cents ?? creator.price_cents * (s.plan === 'year' ? YEAR_IN_MONTHS : 1),
          renews: s.current_period_end,
          cancel: backUrl(`salt://subscribe/${creator_id}`),
          contact: CONTACT,
        });
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: FROM, to: [to], ...mail }),
        }).catch(() => null);
        if (!res?.ok) {
          // Tomorrow again.
          await db.from('subscriptions').update({ reminded_at: s.reminded_at }).match(row);
          throw new Error(`Resend answered ${res?.status ?? 'nothing'}`);
        }
        sent += 1;
      } catch (e) {
        console.error('renewals: one reminder failed', (e as Error).message);
      }
    }
    return json({ due: due.length, sent });
  },
};
