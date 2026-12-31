// Subscribing on a creator's web page, for somebody without a session: POST { link or preview, recipe?, now? } → { url } of
// Stripe's checkout, which asks for the email. Only from a tap on our own page: nothing here answers a link, so no robot or
// message preview opens one. What becomes of the payment is in _shared/web-join.ts.
//   `now`: without the free days, for who had them.
// It sells only when it can be real: on the real copy, or in somebody's look at their own page (`preview`).
import { admin as db } from '../_shared/admin.ts';
import { SITE } from '../_shared/page.ts';
import { checkoutOf, offerOf } from '../_shared/sell.ts';
import { COPY, noStripe, stripe } from '../_shared/stripe.ts';
import { trialDaysFor } from '../_shared/pricing.ts';

const CORS = {
  'Access-Control-Allow-Origin': SITE,
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'content-type',
  Vary: 'Origin',
};
const say = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
const no = (error: string, status = 400) => say({ error }, status);
const CLOSED = 'Subscribing is closed for a moment. Try again later.';

/** Asks for each address and each creator, an hour. */
const EACH = { address: 20, creator: 300 };

async function answer(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return say({});
  if (req.method !== 'POST') return no('Use POST', 405);
  // A form on another page can't send this without asking first, and CORS says no.
  if (!req.headers.get('content-type')?.includes('application/json')) return no('Send JSON', 415);
  const { link, preview, recipe, now } = await req.json().catch(() => ({}));

  const looks = typeof preview === 'string' && /^[0-9a-f]{64}$/.test(preview);
  if (!looks && COPY !== 'real') return no('Not yet', 403);
  if (!looks && !(typeof link === 'string' && link.length <= 40)) return no('Whose page?');
  if (!stripe) {
    await noStripe();
    return no(CLOSED, 423);
  }
  const { data: state, error: off } = await db.rpc('payments_state');
  if (off || state !== 'open') return no(CLOSED, 423);

  const { data: page, error } = looks
    ? await db.rpc('preview_page', { token: preview })
    : await db.rpc('link_page', { wanted: link });
  if (error) throw error;
  if (!page?.id) return no('This page isn’t here any more. Open it again.', 404);

  const from = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  for (const [who, most] of [
    [`address ${from}`, EACH.address],
    [`creator ${page.id}`, EACH.creator],
  ] as const) {
    const { data: fine, error: unsure } = await db.rpc('web_try', { who, what: 'join', most });
    if (unsure) throw unsure;
    if (!fine) return no('That’s a lot of tries. Try again in an hour.', 429);
  }

  const offer = await offerOf(stripe, db, page.id, looks);
  if (offer === 'nothing') return no('There’s nothing to subscribe to yet.');
  if (offer === 'unpaid') return no('This creator can’t take payments yet.');
  const trial = trialDaysFor(offer.trialDays, now === true);
  // Only one of theirs; the database looks again.
  const wanted = (page.recipes as { id: string }[]).find((r) => r.id === recipe)?.id;
  const meta = { web: 'yes', creator_id: page.id, ...(wanted && { recipe_id: wanted }) };
  const session = await stripe.checkout.sessions.create({
    ...checkoutOf(offer, trial, meta),
    success_url: `${SITE}/_/in/{CHECKOUT_SESSION_ID}`,
    cancel_url: looks ? `${SITE}/_/preview/${preview}` : `${SITE}/${page.link}`,
  });
  return say({ url: session.url });
}

export default {
  fetch: (req: Request) =>
    answer(req).catch((e) => {
      console.error(
        'join',
        String((e as Error).message)
          .split('\n')[0]
          .slice(0, 300),
      );
      return no('Stripe didn’t answer. Try again in a moment.', 502);
    }),
};
