// Substack paying-fan import (creator tools, task 5). POST { csv } by a creator with payouts set
// up. Keeps the list's paying fans; fans who sign in to salt with one of those emails open this
// creator's paid recipes free until 90 days after the creator's first import (re-uploads refresh
// the list but never extend that). Fans missing from a new upload lose access at once.
// → { paid, matched, added, removed, expiresAt }
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { admin } from '../_shared/admin.ts';
import { bridgeEnd, paidEmails, planImport } from '../_shared/substack.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
/** Big enough for tens of thousands of subscribers. */
const MAX_BYTES = 8 * 1024 * 1024;

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    const { csv } = (await req.json().catch(() => ({}))) as { csv?: string };
    if (typeof csv !== 'string' || !csv.trim()) return json({ error: 'Send the CSV as csv' }, 400);
    if (csv.length > MAX_BYTES) return json({ error: 'That file is too big' }, 413);

    const { data: creator } = await admin
      .from('profiles')
      .select('payouts_ready')
      .eq('id', me)
      .maybeSingle();
    if (!creator?.payouts_ready) return json({ error: 'Set up payouts first' }, 403);

    const incoming = paidEmails(csv);
    if (!incoming.length)
      return json(
        { error: 'No paying subscribers found. Upload the paid list from Substack.' },
        422,
      );

    // The bridge: 90 days from the first import, kept by every later one.
    let { data: bridge } = await admin
      .from('substack_bridges')
      .select('expires_at')
      .eq('creator_id', me)
      .maybeSingle();
    if (!bridge) {
      const expires_at = bridgeEnd(new Date()).toISOString();
      const made = await admin
        .from('substack_bridges')
        .insert({ creator_id: me, expires_at })
        .select('expires_at')
        .single();
      if (made.error) return json({ error: made.error.message }, 500);
      bridge = made.data;
    }

    const { data: rows, error: readError } = await admin
      .from('linked_memberships')
      .select('email')
      .eq('creator_id', me);
    if (readError) return json({ error: readError.message }, 500);
    const { added, removed } = planImport(
      (rows ?? []).map((r) => r.email as string),
      incoming,
    );

    if (removed.length) {
      const { error } = await admin
        .from('linked_memberships')
        .delete()
        .eq('creator_id', me)
        .in('email', removed);
      if (error) return json({ error: error.message }, 500);
    }
    for (let i = 0; i < incoming.length; i += 500) {
      const { error } = await admin.from('linked_memberships').upsert(
        incoming.slice(i, i + 500).map((email) => ({
          creator_id: me,
          email,
          expires_at: bridge!.expires_at,
        })),
        { onConflict: 'creator_id,email' },
      );
      if (error) return json({ error: error.message }, 500);
    }

    const { data: matched } = await admin.rpc('count_accounts', { emails: incoming });
    return json({
      paid: incoming.length,
      matched: matched ?? 0,
      added: added.length,
      removed: removed.length,
      expiresAt: bridge!.expires_at,
    });
  }),
};
