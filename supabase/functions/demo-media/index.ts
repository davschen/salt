// One-off: puts the eight demo videos on the owner's account (docs/tasks/backend.md, Task 3), and
// takes the old demos away. Remove once done. Only this repository's split-test workflow can call
// it: it brings GitHub's own signed token, so there's no key to keep anywhere.
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5';
import Mux from 'npm:@mux/mux-node@15';

import { admin } from '../_shared/admin.ts';
import { cuesFrom } from '../_shared/split-video.ts';
import { writeOut } from '../_shared/voice.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const GITHUB = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new URL(`${GITHUB}/.well-known/jwks`));
/** The owner, and what stays of the old demos: Maria's paid chicken, to check the paywall with. */
const OWNER = 'a85ff5f8-c7fa-48c3-a2ba-7a384bdfc682';
const KEPT_RECIPE = 'e1d72026-7307-a5d4-1484-9387f5c7a8b1';
const mux = new Mux({
  tokenId: Deno.env.get('MUX_TOKEN_ID'),
  tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
});

async function allowed(req: Request) {
  const token = (req.headers.get('x-github') ?? '').trim();
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: GITHUB, audience: 'salt-demos' });
    return payload.repository === 'davschen/salt' && payload.ref === 'refs/heads/split-test';
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !(await allowed(req))) return json({ error: 'No' }, 403);
  const action = new URL(req.url).searchParams.get('do');
  try {
    if (action === 'hear')
      return json({
        cues: cuesFrom(await writeOut(new Blob([await req.arrayBuffer()], { type: 'audio/aac' }))),
      });
    const body = await req.json().catch(() => ({}));
    if (action === 'upload') {
      const upload = await mux.video.uploads.create({
        cors_origin: '*',
        new_asset_settings: {
          playback_policy: ['signed'],
          passthrough: OWNER,
          video_quality: 'basic',
        },
      });
      return json({ id: upload.id, url: upload.url });
    }
    if (action === 'post') {
      const { recipe, chapters, uploadId } = body;
      const { data: there } = await admin
        .from('recipes')
        .select('id')
        .match({ creator_id: OWNER, credit: recipe.credit })
        .maybeSingle();
      if (there) return json({ id: there.id, already: true });
      let assetId: string | undefined;
      for (let i = 0; i < 40 && !assetId; i++) {
        assetId = (await mux.video.uploads.retrieve(uploadId)).asset_id ?? undefined;
        if (!assetId) await new Promise((r) => setTimeout(r, 1500));
      }
      if (!assetId) return json({ error: 'Upload not finished' }, 409);
      const asset = await mux.video.assets.retrieve(assetId);
      const { data, error } = await admin
        .from('recipes')
        .insert({
          ...{ title: recipe.title, description: recipe.description, credit: recipe.credit },
          ...{ intro: recipe.intro, duration: recipe.duration, serves: 4, access: 'free', hue: 0 },
          ...{ creator_id: OWNER, mux_asset_id: assetId },
          mux_playback_id: asset.playback_ids?.find((p) => p.policy === 'signed')?.id,
        })
        .select('id')
        .single();
      if (error) throw error;
      const rows = chapters.map((c: object, position: number) => ({
        ...{ ...c, position, recipe_id: data.id },
      }));
      const { error: failed } = await admin.from('chapters').insert(rows);
      if (failed) {
        await admin.from('recipes').delete().eq('id', data.id);
        throw failed;
      }
      return json({ id: data.id });
    }
    // The owner's yes, in chat, 2026-12-23: the old demos, their creators and videos, for good.
    if (action === 'remove-old') {
      const { data: old, error } = await admin
        .from('recipes')
        .select('id,title,creator_id,mux_asset_id')
        .eq('demo', true)
        .neq('id', KEPT_RECIPE);
      if (error) throw error;
      const { data: kept } = await admin
        .from('recipes')
        .select('creator_id')
        .eq('id', KEPT_RECIPE)
        .single();
      const gone: string[] = [];
      for (const r of old ?? []) {
        const { error: failed } = await admin.from('recipes').delete().eq('id', r.id);
        if (failed) throw failed;
        if (r.mux_asset_id) await mux.video.assets.delete(r.mux_asset_id);
        gone.push(r.title);
      }
      const makers = [...new Set((old ?? []).map((r) => r.creator_id))].filter(
        (id) => id !== kept!.creator_id,
      );
      const { error: left } = await admin
        .from('profiles')
        .delete()
        .in('id', makers)
        .eq('demo', true);
      if (left) throw left;
      return json({ gone, creators: makers.length });
    }
    return json({ error: 'Unknown' }, 400);
  } catch (e) {
    console.error('demo-media', action, (e as Error).message);
    return json({ error: String((e as Error).message).slice(0, 300) }, 502);
  }
});
