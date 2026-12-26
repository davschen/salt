// Deletes the signed-in person's account for good (App Store rule 5.1.1(v)).
// DELETE → { deleted: true }. In order: end every paid subscription they pay or receive (no more
// charges either way), delete their videos on Mux, delete their profile (the database removes
// their recipes, calendar, likes, follows and comments with it), then the sign-in itself.
import { withSupabase } from 'npm:@supabase/server';
import Mux from 'npm:@mux/mux-node@15';

import { admin } from '../_shared/admin.ts';
import { billing, json, noStripe, stripe } from '../_shared/stripe.ts';
import { end } from '../_shared/subscriptions.ts';

const muxReady = Deno.env.get('MUX_TOKEN_ID') && Deno.env.get('MUX_TOKEN_SECRET');
const mux = muxReady
  ? new Mux({
      tokenId: Deno.env.get('MUX_TOKEN_ID'),
      tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
    })
  : null;

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'DELETE') return json({ error: 'Use DELETE' }, 405);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    // What they pay couldn't be ended: then nothing is deleted.
    if (!stripe) return noStripe();

    const { data: subs, error: subsError } = await admin
      .from('subscriptions')
      .select('stripe_subscription_id')
      .or(`fan_id.eq.${me},creator_id.eq.${me}`)
      .not('stripe_subscription_id', 'is', null);
    if (subsError) return json({ error: subsError.message }, 500);
    try {
      for (const { stripe_subscription_id: id } of subs ?? []) await end(stripe, id as string);
      // And what our table doesn't know of: everything their customer still pays at Stripe.
      const { stripe_customer_id: customer } = await billing(admin, me);
      if (customer)
        for await (const sub of stripe.subscriptions.list({ customer })) await end(stripe, sub.id);
    } catch (e) {
      console.error('account', (e as Error).message);
      return json({ error: 'Could not end a subscription' }, 502);
    }

    const { data: videos } = await admin
      .from('recipes')
      .select('mux_asset_id')
      .eq('creator_id', me)
      .not('mux_asset_id', 'is', null);
    for (const { mux_asset_id: id } of videos ?? []) {
      await mux?.video.assets.delete(id as string).catch(() => undefined);
    }

    const { error: profileError } = await admin.from('profiles').delete().eq('id', me);
    if (profileError) return json({ error: profileError.message }, 500);
    const { error: userError } = await admin.auth.admin.deleteUser(me);
    if (userError) return json({ error: userError.message }, 500);
    return json({ deleted: true });
  }),
};
