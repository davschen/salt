// cookwithsalt.com/subscriptions: cancelling and changing the card for somebody without the app (California wants a way online
// for who signed up online). No session: an emailed link is the proof.
// POST { email } → always { ok }, whoever it is and at the same speed: never whether an address subscribes.
// POST { token } → { pages: [{ creators, url }] }, Stripe's page for each card they pay with. The link works once.
import { admin as db } from '../_shared/admin.ts';
import { copyOf } from '../_shared/copy.ts';
import { manageEmail } from '../_shared/join-words.ts';
import { FROM } from '../_shared/notify.ts';
import { SITE } from '../_shared/page.ts';
import { portal } from '../_shared/settings.ts';
import { noStripe, stripe } from '../_shared/stripe.ts';
import { customersOf, LIVE } from '../_shared/subscriptions.ts';

const CORS = {
  'Access-Control-Allow-Origin': SITE,
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'content-type',
  Vary: 'Origin',
};
const say = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
declare const EdgeRuntime: { waitUntil: (work: Promise<unknown>) => void };

/** Links an hour: for one address of an email, and asked for from one place. */
const EACH = { email: 3, place: 20 };

async function mail(email: string, place: string) {
  for (const [who, most] of [
    [`place ${place}`, EACH.place],
    [`email ${email}`, EACH.email],
  ] as const) {
    const { data: fine, error } = await db.rpc('web_try', { who, what: 'manage', most });
    if (error) throw error;
    if (!fine) return;
  }
  const { data: person, error } = await db.rpc('person_by_email', { address: email });
  if (error) throw error;
  if (!person || !(await paysOf(person)).length) return;
  // On the test copy only to Resend's test addresses, and to the owner.
  if (copyOf(Deno.env.get('SALT_COPY')) !== 'real' && !email.endsWith('@resend.dev')) {
    const { data: owner } = await db.rpc('runs_salt', { person });
    if (!owner) return;
  }
  const { data: token, error: none } = await db.rpc('manage_link', { person });
  if (none) throw none;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM, to: [email], ...manageEmail(`${SITE}/_/manage/${token}`) }),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}`);
}

/** Each customer they are that pays somebody now, and whom. */
async function paysOf(person: string) {
  const pays: { customer: string; creators: string[] }[] = [];
  for (const customer of await customersOf(db, person)) {
    const ids: string[] = [];
    for await (const sub of stripe!.subscriptions.list({ customer, limit: 100 }))
      if (LIVE.has(sub.status) && sub.metadata.creator_id) ids.push(sub.metadata.creator_id);
    if (!ids.length) continue;
    const { data, error } = await db.from('profiles').select('name').in('id', ids);
    if (error) throw error;
    pays.push({ customer, creators: data.map((p) => p.name as string) });
  }
  return pays;
}

async function answer(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return say({});
  if (req.method !== 'POST') return say({ error: 'Use POST' }, 405);
  if (!req.headers.get('content-type')?.includes('application/json'))
    return say({ error: 'Send JSON' }, 415);
  if (!stripe) {
    await noStripe();
    return say({ error: 'That didn’t work. Write to hello@cookwithsalt.com.' }, 503);
  }
  const { email, token } = await req.json().catch(() => ({}));

  if (typeof token === 'string') {
    if (!/^[0-9a-f]{64}$/.test(token)) return say({ error: 'over' }, 410);
    const { data: person, error } = await db.rpc('use_manage_link', { token });
    if (error) throw error;
    if (!person) return say({ error: 'over' }, 410);
    const configuration = await portal(stripe, true);
    const pages = [];
    for (const { customer, creators } of await paysOf(person)) {
      const page = await stripe.billingPortal.sessions.create({
        ...{ customer, configuration, return_url: `${SITE}/subscriptions` },
      });
      pages.push({ creators, url: page.url });
    }
    return say({ pages });
  }

  const to = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (to.length > 254 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(to))
    return say({ error: 'That doesn’t look like an email address.' }, 400);
  const place = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  // Nobody waits for it, so how long it takes says nothing either.
  EdgeRuntime.waitUntil(
    mail(to, place).catch((e) =>
      console.error(
        'manage',
        String((e as Error).message)
          .split('\n')[0]
          .slice(0, 200),
      ),
    ),
  );
  return say({ ok: true });
}

export default {
  fetch: (req: Request) =>
    answer(req).catch((e) => {
      console.error(
        'manage',
        String((e as Error).message)
          .split('\n')[0]
          .slice(0, 300),
      );
      return say({ error: 'That didn’t work. Try again.' }, 502);
    }),
};
