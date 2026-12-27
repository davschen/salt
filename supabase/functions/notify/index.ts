// New-recipe emails (creator tools, task 4). POST { recipeId }, by the recipe's creator right
// after publishing with "Email this to my subscribers" on. They go out once there's a video to
// watch: now, or (→ { later: true }) from the `video` function when it's ready.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { admin } from '../_shared/admin.ts';
import { emailSubscribers } from '../_shared/email-recipe.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    const me = ctx.userClaims?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);
    const { recipeId } = (await req.json().catch(() => ({}))) as { recipeId?: string };
    if (!recipeId) return json({ error: 'recipeId is required' }, 400);
    const { data: recipe } = await admin
      .from('recipes')
      .select('creator_id')
      .eq('id', recipeId)
      .maybeSingle();
    if (!recipe) return json({ error: 'No such recipe' }, 404);
    if (recipe.creator_id !== me) return json({ error: 'Not your recipe' }, 403);
    try {
      const { data: early, error } = await admin
        .from('recipes')
        .update({ email_when_ready: true })
        .eq('id', recipeId)
        .is('video_ready_at', null)
        .select('id');
      if (error) throw error;
      return json(early.length ? { sent: 0, later: true } : await emailSubscribers(recipeId));
    } catch (e) {
      return json({ error: (e as Error).message }, 500);
    }
  }),
};
