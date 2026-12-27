// A creator's own subscribers, so they own their list (creator tools, task 3).
// GET → { subscribers: [{ name, email, plan, startedAt, source }] }, newest first.
// GET ?format=csv → the same as a CSV file. Only ever the caller's own subscribers: the creator
// is the signed-in person, never a parameter. Emails come from auth with the admin client.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { admin } from '../_shared/admin.ts';
import { loadSubscribers, subscribersCsv, type SubscriberRow } from '../_shared/subscribers.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'GET') return json({ error: 'Use GET' }, 405);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);

    let rows: SubscriberRow[];
    try {
      rows = await loadSubscribers(me, {
        subscriptionsOf: async (creatorId) => {
          const { data, error } = await admin
            .from('subscriptions')
            .select('fan_id,plan,started_at,fan:profiles!fan_id(name)')
            .eq('creator_id', creatorId)
            .order('started_at', { ascending: false });
          if (error) throw error;
          // deno-lint-ignore no-explicit-any
          return (data ?? []).map((s: any) => ({
            fan_id: s.fan_id,
            plan: s.plan,
            started_at: s.started_at,
            name: (Array.isArray(s.fan) ? s.fan[0]?.name : s.fan?.name) ?? null,
          }));
        },
        emailOf: async (id) => (await admin.auth.admin.getUserById(id)).data.user?.email ?? null,
      });
    } catch (e) {
      return json({ error: (e as Error).message }, 500);
    }

    if (new URL(req.url).searchParams.get('format') === 'csv')
      return new Response(subscribersCsv(rows), {
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': 'attachment; filename="subscribers.csv"',
        },
      });
    return json({ subscribers: rows });
  }),
};
