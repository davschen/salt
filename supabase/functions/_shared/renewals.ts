// Reminders about subscriptions that renew by themselves (California, Business and Professions Code
// 17602; the terms promise them): who's due one, and what it says. Plain TypeScript, tested by Jest.
import { escape } from './notify.ts';

const DAY = 86_400_000;

export type Renewing = {
  plan: 'month' | 'year';
  sample: boolean;
  started_at: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  reminded_at: string | null;
};

/** Yearly: 15 to 45 days before it renews, started early so a failed day has others after it. */
const FIRST = 40;
const LAST = 16;
/** Monthly: once a year, a little early so it's never more than a year. */
const YEARLY = 350;

/** Whether this subscriber gets a reminder today. */
export function reminderDue(s: Renewing, now: number): boolean {
  // Nothing to warn about: no money, or it's already ending.
  if (s.sample || s.cancel_at_period_end) return false;
  const last = s.reminded_at ? Date.parse(s.reminded_at) : null;
  if (s.plan === 'month') return now - (last ?? Date.parse(s.started_at)) >= YEARLY * DAY;
  if (!s.current_period_end) return false;
  const left = (Date.parse(s.current_period_end) - now) / DAY;
  return left >= LAST && left <= FIRST && (last === null || now - last > 60 * DAY);
}

export type RenewalEmail = {
  creator: string;
  plan: 'month' | 'year';
  cents: number;
  /** When it's charged next. */
  renews: string | null;
  /** Where the subscription is cancelled. */
  cancel: string;
  contact: string;
};

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

/** The email: subject, HTML and plain text. Everything from people is escaped. */
export function renewalEmail(e: RenewalEmail) {
  const day =
    e.renews &&
    new Date(e.renews).toLocaleDateString('en-US', {
      ...{ month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' },
    });
  const price = `${money(e.cents)} every ${e.plan}`;
  const subject =
    e.plan === 'year' && day
      ? `Your subscription to ${e.creator} renews on ${day}`
      : `Your subscription to ${e.creator}: ${price}`;
  const what = `You subscribe to ${e.creator} on salt. It costs ${price}.`;
  const next = `It renews by itself${day ? `, next on ${day},` : ''} until you cancel.`;
  const how = `To cancel, open ${e.creator}'s subscription in salt and tap Cancel subscription. You keep everything until the time you've paid for ends.`;
  const p = 'margin:0 0 16px;font-size:16px;line-height:1.5';
  const html = `<!doctype html><html><body style="margin:0;background:#f4ece0;font-family:-apple-system,Helvetica,Arial,sans-serif;color:#231f1c">
<div style="max-width:480px;margin:0 auto;padding:32px 20px">
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.2;font-weight:600">${escape(subject)}</h1>
<p style="${p}">${escape(what)} ${escape(next)}</p>
<p style="${p}">${escape(how)}</p>
<a href="${escape(e.cancel)}" style="display:inline-block;background:#231f1c;color:#fbf6ee;text-decoration:none;font-weight:600;padding:14px 24px;border-radius:999px">Manage or cancel</a>
<p style="margin:32px 0 0;font-size:13px;color:#6b625a">We send this once a year, so a subscription never renews without you knowing. Questions: ${escape(e.contact)}</p>
</div></body></html>`;
  const text = `${what} ${next}\n\n${how}\n\nManage or cancel: ${e.cancel}\n\nQuestions: ${e.contact}\n`;
  return { subject, html, text };
}

/** What they tick on Stripe's page before paying: a yes to renewing, apart from the payment. */
export function renewalConsent(plan: 'month' | 'year', cents: number, trialDays: number): string {
  const free = trialDays ? `free for ${trialDays} days, then ` : '';
  return `I agree that this renews by itself: ${free}${money(cents)} every ${plan}, until I cancel. I can cancel any time in salt.`;
}
