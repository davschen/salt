// Pretend checkout, done on the server so the app can't grant itself access.
// POST { creatorId, plan: 'month' | 'year' } subscribes; DELETE { creatorId } cancels.
// When Stripe is live, set the secret PAYMENTS=stripe and this stops accepting requests.
import { withSupabase } from 'npm:@supabase/server';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (Deno.env.get('PAYMENTS') === 'stripe') return json({ error: 'Checkout moved to Stripe' }, 410);
    if (req.method !== 'POST' && req.method !== 'DELETE') return json({ error: 'Method not allowed' }, 405);

    const fan = ctx.userClaims?.sub;
    const { creatorId, plan } = await req.json().catch(() => ({}));
    if (!fan || typeof creatorId !== 'string') return json({ error: 'creatorId is required' }, 400);
    if (creatorId === fan) return json({ error: "You can't subscribe to yourself" }, 400);

    const db = ctx.supabaseAdmin;
    if (req.method === 'DELETE') {
      const { error } = await db.from('subscriptions').delete().match({ fan_id: fan, creator_id: creatorId });
      return error ? json({ error: error.message }, 500) : json({ subscribed: false });
    }

    if (plan !== 'month' && plan !== 'year') return json({ error: 'plan must be month or year' }, 400);
    const { count } = await db
      .from('recipes')
      .select('id', { count: 'exact', head: true })
      .match({ creator_id: creatorId, access: 'paid' });
    if (!count) return json({ error: 'This creator has nothing to subscribe to yet' }, 400);

    const { error } = await db
      .from('subscriptions')
      .upsert({ fan_id: fan, creator_id: creatorId, plan, sample: true }, { onConflict: 'fan_id,creator_id' });
    if (error) return json({ error: error.message }, 500);
    // Subscribing also follows, as in the app.
    await db.from('follows').upsert({ follower_id: fan, creator_id: creatorId }, { onConflict: 'follower_id,creator_id' });
    return json({ subscribed: true, plan });
  }),
};
