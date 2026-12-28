// Reminders about subscriptions that renew by themselves (California, Business and Professions Code
// 17602; the terms promise them): who's due one, and what it says. Plain TypeScript, tested by Jest.
import { button, escape, frame, line, small, title } from './email.ts';

const DAY = 86_400_000;

export type Renewing = {
  sample: boolean;
  started_at: string;
  cancel_at_period_end: boolean;
  reminded_at: string | null;
};

/** Once a year, a little early so it's never more than a year. */
const EVERY = 350;

/** Whether this subscriber gets a reminder today. */
export function reminderDue(s: Renewing, now: number): boolean {
  // Nothing to warn about: no money, or it's already ending.
  if (s.sample || s.cancel_at_period_end) return false;
  const last = s.reminded_at ? Date.parse(s.reminded_at) : null;
  return now - (last ?? Date.parse(s.started_at)) >= EVERY * DAY;
}

export type RenewalEmail = {
  creator: string;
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
  const price = `${money(e.cents)} every month`;
  const subject = `Your subscription to ${e.creator}: ${price}`;
  const what = `You subscribe to ${e.creator} on Salt. It costs ${price}.`;
  const next = `It renews by itself${day ? `, next on ${day},` : ''} until you cancel.`;
  const how = `To cancel, open ${e.creator}'s subscription in Salt and tap Cancel subscription, or go to cookwithsalt.com/subscriptions. You keep everything until the time you've paid for ends.`;
  const html = frame(subject, [
    title(subject),
    line(`${what} ${next}`),
    line(how),
    button('Manage or cancel', e.cancel),
    small(
      `We send this once a year, so a subscription never renews without you knowing. Questions: ${escape(e.contact)}`,
    ),
  ]);
  const text = `${what} ${next}\n\n${how}\n\nManage or cancel: ${e.cancel}\n\nQuestions: ${e.contact}\n`;
  return { subject, html, text };
}

/** What they tick on Stripe's page before paying: a yes to renewing, apart from the payment. */
export function renewalConsent(cents: number, trialDays: number): string {
  const free = trialDays ? `free for ${trialDays} days, then ` : '';
  return `I agree that this renews by itself: ${free}${money(cents)} every month, until I cancel. I can cancel any time in Salt or at cookwithsalt.com/subscriptions.`;
}
