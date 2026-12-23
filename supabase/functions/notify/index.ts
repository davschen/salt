// New-recipe emails (creator tools, task 4). POST { recipeId }, by the recipe's creator right
// after publishing with "Email this to my subscribers" on. Emails every active subscriber who
// hasn't turned this creator off, once per recipe (recipe_emails). Without RESEND_API_KEY it
// only logs how many it would send, so everything can be tried before email is set up.
import { withSupabase } from 'npm:@supabase/server';
import Mux from 'npm:@mux/mux-node@15';

import { admin } from '../_shared/admin.ts';
import { batches, recipeEmail, recipients, unsubscribeToken } from '../_shared/notify.ts';
import { signingSecret } from '../_shared/secret.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const RESEND = Deno.env.get('RESEND_API_KEY');
// Resend's test sender until salt has its own domain.
const FROM = Deno.env.get('RESEND_FROM') ?? 'salt <onboarding@resend.dev>';
const BASE = Deno.env.get('SUPABASE_URL')!;

async function cover(playbackId: string | null) {
  if (!playbackId || !Deno.env.get('MUX_SIGNING_KEY_ID')) return undefined;
  const mux = new Mux({
    tokenId: Deno.env.get('MUX_TOKEN_ID'),
    tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
    jwtSigningKey: Deno.env.get('MUX_SIGNING_KEY_ID'),
    jwtPrivateKey: Deno.env.get('MUX_SIGNING_KEY_PRIVATE'),
  });
  // Long enough to open the email weeks later.
  const token = await mux.jwt.signPlaybackId(playbackId, { type: 'thumbnail', expiration: '60d' });
  return `https://image.mux.com/${playbackId}/thumbnail.jpg?width=880&token=${token}`;
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    const { recipeId } = (await req.json().catch(() => ({}))) as { recipeId?: string };
    if (!recipeId) return json({ error: 'recipeId is required' }, 400);

    const { data: recipe } = await admin
      .from('recipes')
      .select(
        'id,creator_id,title,mux_playback_id,taken_down_at,creator:profiles!creator_id(name,suspended_at)',
      )
      .eq('id', recipeId)
      .maybeSingle();
    if (!recipe) return json({ error: 'No such recipe' }, 404);
    if (recipe.creator_id !== me) return json({ error: 'Not your recipe' }, 403);

    // deno-lint-ignore no-explicit-any
    const by = [recipe.creator as any].flat()[0];
    if (recipe.taken_down_at || by?.suspended_at) return json({ sent: 0 });

    // Claim the recipe first: a second call (a retry, a double tap) finds it taken.
    const claim = await admin.from('recipe_emails').insert({ recipe_id: recipeId });
    if (claim.error) {
      if (claim.error.code === '23505') return json({ sent: 0, already: true });
      return json({ error: claim.error.message }, 500);
    }

    const [{ data: subs }, { data: off }] = await Promise.all([
      admin.from('subscriptions').select('fan_id').eq('creator_id', me),
      admin.from('email_prefs').select('person_id').eq('creator_id', me).eq('new_recipes', false),
    ]);
    const to = recipients(
      (subs ?? []).map((s) => s.fan_id as string),
      (off ?? []).map((p) => p.person_id as string),
    );

    const creator = by?.name || 'A creator';
    const image = await cover(recipe.mux_playback_id).catch(() => undefined);
    let sent = 0;
    let failed = 0;

    for (const group of batches(to)) {
      const emails = [];
      for (const fan of group) {
        const address = (await admin.auth.admin.getUserById(fan)).data.user?.email;
        if (!address) continue;
        const token = await unsubscribeToken(signingSecret(), fan, me);
        const mail = recipeEmail({
          title: recipe.title,
          creator,
          cover: image,
          open: `salt://recipe/${recipe.id}`,
          unsubscribe: `${BASE}/functions/v1/unsubscribe?t=${encodeURIComponent(token)}`,
        });
        emails.push({ from: FROM, to: [address], ...mail });
      }
      if (!emails.length) continue;
      if (!RESEND) {
        // No key yet: say what would go out, without anyone's address.
        console.log(`notify: would email ${emails.length} subscribers about recipe ${recipe.id}`);
        sent += emails.length;
        continue;
      }
      const res = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(emails),
      });
      if (res.ok) sent += emails.length;
      else {
        failed += emails.length;
        console.error(
          `notify: batch failed for recipe ${recipe.id}: ${res.status} ${await res.text()}`,
        );
      }
    }

    await admin.from('recipe_emails').update({ count: sent }).eq('recipe_id', recipeId);
    return json({ sent, failed, logged: !RESEND });
  }),
};
