// Blocking people, and dealing with reports. The rules are in the database (the `safety`
// migration); what's here is the money: nobody keeps paying for what they can't see.
// POST { block: personId } → { ok }: cancels what either of you pays the other, at once and
//   without a refund, then hides you from each other. Unblocking doesn't bring that back.
// POST { settle: { kind, id, action } } → { ok }, salt's owner only. Suspending a creator pauses
//   what their subscribers pay (nothing is charged meanwhile); undoing or restoring it carries on.
import { withSupabase } from 'npm:@supabase/server';

import { admin } from '../_shared/admin.ts';
import { stripe } from '../_shared/stripe.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const isId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id);

/** The subscriptions these match, with their id on Stripe (none for sample ones). */
async function subscriptions(match: { fan_id?: string; creator_id: string }) {
  const { data, error } = await admin
    .from('subscriptions')
    .select('stripe_subscription_id')
    .match(match);
  if (error) throw error;
  return (data ?? []).flatMap((s) => (s.stripe_subscription_id as string | null) ?? []);
}

/** Already ended is fine; anything else has to stop us, so nobody keeps being charged. */
async function unlessGone(work: Promise<unknown> | undefined) {
  try {
    await work;
  } catch (e) {
    if ((e as { code?: string }).code !== 'resource_missing') throw e;
  }
}

async function block(me: string, them: string) {
  for (const pair of [
    { fan_id: me, creator_id: them },
    { fan_id: them, creator_id: me },
  ]) {
    const paid = await subscriptions(pair);
    if (paid.length && !stripe) throw new Error('No Stripe key');
    for (const id of paid) await unlessGone(stripe?.subscriptions.cancel(id));
    const { error } = await admin.from('subscriptions').delete().match(pair);
    if (error) throw error;
    const follow = { follower_id: pair.fan_id, creator_id: pair.creator_id };
    await admin.from('follows').delete().match(follow);
  }
  const { error } = await admin
    .from('blocks')
    .upsert({ blocker_id: me, blocked_id: them }, { ignoreDuplicates: true });
  if (error) throw error;
}

/** Stops, or carries on, what everyone pays this creator. */
async function payments(creator: string, on: boolean) {
  const paid = await subscriptions({ creator_id: creator });
  if (paid.length && !stripe) throw new Error('No Stripe key');
  for (const id of paid)
    await unlessGone(
      stripe?.subscriptions.update(id, { pause_collection: on ? '' : { behavior: 'void' } }),
    );
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    const body = await req.json().catch(() => ({}));
    try {
      if (isId(body.block)) {
        if (body.block === me) return json({ error: 'That’s you' }, 400);
        await block(me, body.block);
        return json({ ok: true });
      }
      const { kind, id, action } = body.settle ?? {};
      if (!isId(id)) return json({ error: 'Who, or what?' }, 400);
      // Asked as the caller: the database says who runs salt.
      const { data: safety, error: asking } = await ctx.supabase.rpc('my_safety');
      if (asking) throw asking;
      if (!safety?.owner) return json({ error: 'Only salt can do that' }, 403);
      if (kind === 'person' && action === 'takeDown') await payments(id, false);
      const { error } = await ctx.supabase.rpc('settle_report', { kind, target: id, action });
      if (error) {
        if (kind === 'person' && action === 'takeDown') await payments(id, true);
        throw error;
      }
      if (kind === 'person' && (action === 'undo' || action === 'restore'))
        await payments(id, true);
      return json({ ok: true });
    } catch (e) {
      console.error('safety', (e as Error).message);
      return json({ error: 'That didn’t work. Try again.' }, 502);
    }
  }),
};
