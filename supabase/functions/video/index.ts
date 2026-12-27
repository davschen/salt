// Recipe videos on Mux. POST { action, ... }:
//   upload            → { id, url }: a Mux direct-upload URL the app PUTs the file to (any size).
//   attach            { recipeId, uploadId } → { ok }: links the finished upload to your recipe.
//   play              { ids } → { [recipeId]: { stream, poster } }: short-lived signed links.
//                     None for a video that can't play yet. Full video if you may watch it; otherwise a short preview, enforced by Mux.
//   storyboard        { id } → { url, tile_width, tile_height, tiles }, or null: small pictures of
//                     the whole video in one image, if you may watch all of it. (Mux allows only ten single
//                     stills of a short video.)
//   ready             → { ok }: looks whether posted videos can play yet, and reads timers that
//                     couldn't be read before posting (the database asks).
//   delete            { recipeId } → { ok }: removes your recipe and its video on Mux.
//   sweep             → { deleted }: removes your own videos that no recipe uses and are over an
//                     hour old (picked but never published, or lost when the app closed). Mux's
//                     plan caps how many videos we keep, so leftovers cost real space.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import Mux from 'npm:@mux/mux-node@15.5.1';

import { admin } from '../_shared/admin.ts';
import { askAI } from '../_shared/ai.ts';
import { apart, coverQuestion, MOST, readCover, spread } from '../_shared/cover.ts';
import { emailSubscribers } from '../_shared/email-recipe.ts';
import { tooMuch } from '../_shared/limits.ts';
import { tooLong } from '../_shared/longest.ts';
import { cutTiles } from '../_shared/tiles.ts';
import { givesTime, readTimings } from '../_shared/timing.ts';
import { stillsAt, streamParams } from '../_shared/preview.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const key = (name: string, legacy: string) =>
  JSON.parse(Deno.env.get(name) ?? '{}').default ?? Deno.env.get(legacy) ?? '';
const PUBLISHABLE = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const mux = new Mux({
  tokenId: Deno.env.get('MUX_TOKEN_ID'),
  tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
  jwtSigningKey: Deno.env.get('MUX_SIGNING_KEY_ID'),
  jwtPrivateKey: Deno.env.get('MUX_SIGNING_KEY_PRIVATE'),
});

const json = (body: unknown, status = 200) => Response.json(body, { status });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Row = {
  id: string;
  duration: number;
  mux_playback_id: string | null;
  cover_at: number | null;
  mux_asset_id: string | null;
  video_ready_at: string | null;
};

/** Someone's videos that belong to a recipe of theirs. Throws rather than guess: anything not in it can be deleted. */
async function linkedAssets(userId: string): Promise<Set<string>> {
  const { data, error } = await admin
    .from('recipes')
    .select('mux_asset_id')
    .eq('creator_id', userId)
    .not('mux_asset_id', 'is', null);
  if (error) throw error;
  return new Set(data.map((r) => r.mux_asset_id as string));
}

/**
 * Deletes someone's own videos that no recipe uses and that are at least `age` seconds old (a
 * newer one may still be on its way to a recipe). Returns how many went.
 */
async function clearLeftovers(userId: string, age: number): Promise<number> {
  const linked = await linkedAssets(userId);
  const before = Date.now() / 1000 - age;
  let deleted = 0;
  for await (const asset of mux.video.assets.list({ limit: 100 })) {
    if (asset.passthrough !== userId || linked.has(asset.id)) continue;
    if (Number(asset.created_at) > before) continue;
    // Two sweeps can meet: one already gone mustn't stop the rest.
    await mux.video.assets.delete(asset.id).then(
      () => deleted++,
      (e) => console.warn('leftover', asset.id, e?.status),
    );
  }
  return deleted;
}

declare const EdgeRuntime: { waitUntil: (work: Promise<unknown>) => void };
/**
 * Whether a recipe's video can play yet. The first time it does, others see the recipe, its
 * followers hear, and its subscribers are emailed if its creator wanted that.
 */
async function ready(recipeId: string, assetId: string): Promise<boolean> {
  const { status, duration } = await mux.video.assets.retrieve(assetId);
  if (status !== 'ready') return false;
  if (tooLong(duration ?? 0)) {
    // Mux may only know by now. The app doesn't let anyone get here.
    console.warn('too long', recipeId, duration);
    const none = { mux_asset_id: null, mux_playback_id: null };
    await admin.from('recipes').update(none).eq('id', recipeId);
    await mux.video.assets.delete(assetId);
    return false;
  }
  const { data: email, error } = await admin.rpc('video_is_ready', { recipe: recipeId });
  if (error) throw error;
  EdgeRuntime.waitUntil(fillCover(recipeId).catch(said('cover', recipeId)));
  if (email) EdgeRuntime.waitUntil(emailSubscribers(recipeId).catch(said('email', recipeId)));
  return true;
}
const said = (what: string, id: string) => (e: unknown) =>
  console.error(what, id, (e as Error).message);
/** The small pictures of a whole video that Mux keeps in one image, and where that is. */
async function storyboard(pid: string) {
  const token = await mux.jwt.signPlaybackId(pid, { type: 'storyboard', expiration: '6h' });
  const at = `https://image.mux.com/${pid}/storyboard`;
  const found = await fetch(`${at}.json?token=${token}`);
  if (!found.ok) throw new Error(`storyboard ${found.status}`);
  const { tile_width, tile_height, tiles } = (await found.json()) as Board;
  return { url: `${at}.jpg?token=${token}`, tile_width, tile_height, tiles };
}
type Board = {
  tile_width: number;
  tile_height: number;
  tiles: { start: number; x: number; y: number }[];
};

/** The moments of a posted video that would do as its cover, the best first, from its storyboard. */
async function covers(pid: string): Promise<number[]> {
  const board = await storyboard(pid);
  const tiles = spread(board.tiles, MOST);
  const image = await fetch(board.url);
  if (!image.ok) throw new Error(`storyboard image ${image.status}`);
  const pictures = cutTiles(new Uint8Array(await image.arrayBuffer()), { ...board, tiles });
  const best = readCover(await askAI(coverQuestion(pictures)), pictures.length);
  return best.map((i) => tiles[i].start);
}

/** A recipe whose phone didn't pick its cover gets one from the storyboard, once. */
async function fillCover(recipeId: string) {
  const { data: r, error } = await admin
    .from('recipes')
    .update({ cover_tried_at: new Date().toISOString() })
    .eq('id', recipeId)
    .is('cover_tried_at', null)
    .is('cover_at', null)
    .not('video_ready_at', 'is', null)
    .select('mux_playback_id')
    .maybeSingle();
  if (error) throw error;
  if (!r?.mux_playback_id) return;
  const picks = apart(await covers(r.mux_playback_id));
  if (!picks.length) return console.warn('cover', recipeId, 'none picked');
  const { error: failed } = await admin
    .from('recipes')
    .update({ cover_at: picks[0], covers: picks })
    .eq('id', recipeId)
    // Its creator may have chosen one meanwhile.
    .is('cover_at', null);
  if (failed) throw failed;
  console.log('cover', recipeId, 'at', picks.join(', '));
}

/**
 * A recipe that was posted before its timers could be read gets them now, once. One with any timing
 * is left alone: what's missing there, its creator took off.
 */
async function fillTimers(recipeId: string) {
  const { data: r, error } = await admin
    .from('recipes')
    .update({ timers_read_at: new Date().toISOString() })
    .eq('id', recipeId)
    .is('timers_read_at', null)
    .select('title,intro,chapters(position,start,text,timing)')
    .maybeSingle();
  if (error) throw error;
  const chapters = [...(r?.chapters ?? [])].sort((a, b) => a.position - b.position);
  // With timers already, they stay as they are: only what you do in each step may be missing.
  const none = !chapters.some((c) => c.timing);
  const needed = (c: (typeof chapters)[number]) =>
    none ? givesTime(c.text) : c.timing && !c.timing.does;
  if (!r || !chapters.some(needed)) return;
  const read = await readTimings(
    {
      title: r.title,
      chapters: chapters.map((c, i) => ({ start: c.start, text: r.intro && !i ? '' : c.text })),
      ...{ recipe: '', said: '', seen: '' },
    },
    askAI,
  );
  for (const [i, c] of chapters.entries()) {
    const found = read.timing[i];
    if (!found || (!none && !(needed(c) && found.does))) continue;
    const update = admin
      .from('chapters')
      .update({ timing: none ? found : { ...c.timing, does: found.does } })
      .match({ recipe_id: recipeId, position: c.position, text: c.text });
    // Not over a change made meanwhile.
    const { error: failed } = await (none
      ? update.is('timing', null)
      : update.eq('timing->>verb', c.timing.verb));
    if (failed) throw failed;
  }
  console.log('timers', recipeId, read.timing.filter(Boolean).length, read.wrong.join(', '));
}

/** Looks until it is, for two minutes; after that the database asks every minute. */
async function watch(recipeId: string, assetId: string) {
  for (let i = 0; i < 60; i++) {
    if (await ready(recipeId, assetId)) return;
    await wait(2000);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  // The caller's own client: access rules see them as themselves (or as signed out).
  const asCaller = createClient(URL_, PUBLISHABLE, {
    global: { headers: auth.startsWith('Bearer ey') ? { Authorization: auth } : {} },
  });
  const user = auth.startsWith('Bearer ey')
    ? (await asCaller.auth.getUser(auth.slice(7))).data.user
    : null;
  const body = await req.json().catch(() => ({}));

  try {
    if (body.action === 'upload') {
      if (!user) return json({ error: 'Sign in first' }, 401);
      const enough = await tooMuch(user.id, 'upload');
      if (enough) return enough;
      const start = () =>
        mux.video.uploads.create({
          cors_origin: '*',
          new_asset_settings: {
            playback_policy: ['signed'],
            passthrough: user.id,
            video_quality: 'basic',
          },
        });
      // The Mux plan holds a set number of videos. When it's full, your own leftovers make room.
      const upload = await start().catch(async (e) => {
        if (!String(e?.message ?? e).includes('limited to')) throw e;
        const cleared = await clearLeftovers(user.id, 600);
        console.warn('upload: Mux plan full, cleared', cleared);
        return cleared ? start() : null;
      });
      if (!upload) return json({ error: 'Video storage is full' }, 507);
      return json({ id: upload.id, url: upload.url });
    }

    // Closed before publishing: an upload that already finished has no recipe to go to.
    if (body.action === 'discard') {
      if (!user) return json({ error: 'Sign in first' }, 401);
      const assetId = (await mux.video.uploads.retrieve(String(body.uploadId))).asset_id;
      if (!assetId) return json({ ok: true });
      const asset = await mux.video.assets.retrieve(assetId);
      if (asset.passthrough !== user.id) return json({ error: 'Not your upload' }, 403);
      if (!(await linkedAssets(user.id)).has(assetId)) await mux.video.assets.delete(assetId);
      return json({ ok: true });
    }

    if (body.action === 'attach') {
      if (!user) return json({ error: 'Sign in first' }, 401);
      const { recipeId, uploadId } = body;
      const { data: recipe } = await admin
        .from('recipes')
        .select('creator_id')
        .eq('id', recipeId)
        .maybeSingle();
      if (!recipe || recipe.creator_id !== user.id) {
        console.warn('attach: recipe', recipeId, recipe ? 'owned by someone else' : 'not found');
        return json({ error: 'Not your recipe' }, 403);
      }
      // Mux makes the asset a moment after the upload finishes.
      let assetId: string | undefined;
      for (let i = 0; i < 20 && !assetId; i++) {
        assetId = (await mux.video.uploads.retrieve(uploadId)).asset_id ?? undefined;
        if (!assetId) await wait(1000);
      }
      if (!assetId) return json({ error: 'Upload not finished' }, 409);
      const asset = await mux.video.assets.retrieve(assetId);
      if (asset.passthrough !== user.id) {
        console.warn('attach: upload', uploadId, 'passthrough', asset.passthrough);
        return json({ error: 'Not your upload' }, 403);
      }
      if (tooLong(asset.duration ?? 0)) {
        await mux.video.assets.delete(assetId);
        return json({ error: 'Videos can be up to 10 minutes' }, 413);
      }
      const playback = asset.playback_ids?.find((p) => p.policy === 'signed')?.id;
      const { error } = await admin
        .from('recipes')
        .update({ mux_asset_id: assetId, mux_playback_id: playback, video_ready_at: null })
        .eq('id', recipeId);
      if (error) throw error;
      // Nobody waits here for the video to be ready.
      EdgeRuntime.waitUntil(watch(recipeId, assetId).catch(said('watch', recipeId)));
      EdgeRuntime.waitUntil(fillTimers(recipeId).catch(said('timers', recipeId)));
      return json({ ok: true });
    }

    if (body.action === 'delete') {
      if (!user) return json({ error: 'Sign in first' }, 401);
      const { data: recipe } = await admin
        .from('recipes')
        .select('creator_id, mux_asset_id')
        .eq('id', body.recipeId)
        .maybeSingle();
      if (!recipe || recipe.creator_id !== user.id) return json({ error: 'Not your recipe' }, 403);
      const { error } = await admin.from('recipes').delete().eq('id', body.recipeId);
      if (error) throw error;
      // The recipe is gone either way; a video Mux can't delete now only takes up space.
      if (recipe.mux_asset_id) {
        await mux.video.assets
          .delete(recipe.mux_asset_id)
          .catch((e) => console.error('delete asset', e));
      }
      return json({ ok: true });
    }

    // Your posted recipe is open to edit: its picks, made now if it has none yet.
    if (body.action === 'covers') {
      if (!user) return json({ error: 'Sign in first' }, 401);
      const { data: recipe } = await admin
        .from('recipes')
        .select('creator_id,cover_at,covers,mux_playback_id,video_ready_at')
        .eq('id', body.recipeId)
        .maybeSingle();
      if (!recipe || recipe.creator_id !== user.id) return json({ error: 'Not your recipe' }, 403);
      if (recipe.covers?.length) return json({ covers: recipe.covers });
      if (!recipe.mux_playback_id || !recipe.video_ready_at) return json({ covers: [] });
      const enough = await tooMuch(user.id, 'cover');
      if (enough) return enough;
      // The one it has was Salt's pick, unless `covers` is empty (its creator's own).
      const has = recipe.covers === null && recipe.cover_at !== null ? [recipe.cover_at] : [];
      const picks = apart([...has, ...(await covers(recipe.mux_playback_id))]);
      if (!picks.length) return json({ covers: [] });
      const { error } = await admin
        .from('recipes')
        .update({ covers: picks, cover_at: recipe.cover_at ?? picks[0] })
        .eq('id', body.recipeId);
      if (error) throw error;
      return json({ covers: picks });
    }

    if (body.action === 'sweep') {
      if (!user) return json({ error: 'Sign in first' }, 401);
      const deleted = await clearLeftovers(user.id, 3600);
      if (deleted) console.log('sweep', user.id, deleted);
      return json({ deleted });
    }

    // From the database, while a posted video isn't ready. It only looks, so anyone may ask.
    if (body.action === 'ready') {
      const { data, error } = await admin
        .from('recipes')
        .select('id,mux_asset_id')
        .is('video_ready_at', null)
        .not('mux_asset_id', 'is', null)
        .gt('posted_at', new Date(Date.now() - 86_400_000).toISOString())
        .limit(20);
      if (error) throw error;
      for (const r of data) await ready(r.id, r.mux_asset_id).catch(said('ready', r.id));
      const { data: untimed } = await admin
        .from('recipes')
        .select('id')
        .is('timers_read_at', null)
        .not('mux_asset_id', 'is', null)
        .limit(5);
      for (const r of untimed ?? []) await fillTimers(r.id).catch(said('timers', r.id));
      const { data: uncovered } = await admin
        .from('recipes')
        .select('id')
        .is('cover_at', null)
        .is('cover_tried_at', null)
        .not('video_ready_at', 'is', null)
        .not('mux_asset_id', 'is', null)
        .limit(3);
      for (const r of uncovered ?? []) await fillCover(r.id).catch(said('cover', r.id));
      return json({ ok: true });
    }

    if (body.action === 'play') {
      const ids: string[] = Array.isArray(body.ids) ? body.ids.slice(0, 100) : [];
      if (!ids.length) return json({});
      const [{ data: rows }, { data: full }] = await Promise.all([
        // As the caller: what's hidden from them has no preview either.
        asCaller
          .from('recipes')
          .select('id,duration,cover_at,mux_playback_id,mux_asset_id,video_ready_at')
          .in('id', ids),
        asCaller.rpc('watchable', { ids }),
      ]);
      const open = new Set((full ?? []) as string[]);
      const out: Record<string, { stream: string; poster: string }> = {};
      for (const r of (rows ?? []) as Row[]) {
        const pid = r.mux_playback_id;
        if (!pid) continue;
        // Your own, just posted: links that don't work yet would only show a gray box.
        if (!r.video_ready_at && !(r.mux_asset_id && (await ready(r.id, r.mux_asset_id)))) continue;
        const poster = await mux.jwt.signPlaybackId(pid, {
          ...{ type: 'thumbnail', expiration: '1d' },
          ...(r.cover_at !== null && { params: { time: String(r.cover_at) } }),
        });
        const token = await mux.jwt.signPlaybackId(pid, {
          type: 'video',
          expiration: '6h',
          params: streamParams(open.has(r.id), r.duration),
        });
        out[r.id] = {
          stream: `https://stream.mux.com/${pid}.m3u8?token=${token}`,
          // Phones keep it by its address without the token: the moment tells a new one from the old.
          poster:
            `https://image.mux.com/${pid}/thumbnail.jpg?token=${poster}` +
            (r.cover_at === null ? '' : `#${r.cover_at}`),
        };
      }
      return json(out);
    }

    // A still from the middle of each step, for cook mode's Overview. The time is part of what's
    // signed, so a still can't be turned into another moment of a paid video.
    if (body.action === 'stills') {
      const id = String(body.id);
      const [{ data: r }, { data: seen }, { data: full }] = await Promise.all([
        // Every step's start, also those the caller can't read: an intro's still is from inside it.
        admin
          .from('recipes')
          .select('intro,duration,mux_playback_id,chapters(position,start)')
          .eq('id', id)
          .maybeSingle(),
        asCaller.from('recipes').select('id').eq('id', id).maybeSingle(),
        asCaller.rpc('watchable', { ids: [id] }),
      ]);
      const pid = r?.mux_playback_id;
      if (!r || !seen || !pid) return json({});
      const open = ((full ?? []) as string[]).includes(id);
      const out: Record<number, string> = {};
      for (const [position, middle] of stillsAt(open, r)) {
        const token = await mux.jwt.signPlaybackId(pid, {
          type: 'thumbnail',
          expiration: '1d',
          params: { time: middle.toFixed(1), width: '240' },
        });
        out[position] = `https://image.mux.com/${pid}/thumbnail.jpg?token=${token}`;
      }
      return json(out);
    }

    if (body.action === 'storyboard') {
      const id = String(body.id);
      const [{ data: r }, { data: full }] = await Promise.all([
        asCaller.from('recipes').select('mux_playback_id').eq('id', id).maybeSingle(),
        asCaller.rpc('watchable', { ids: [id] }),
      ]);
      const pid = r?.mux_playback_id;
      // It shows the whole video: nothing for a locked one.
      if (!pid || !((full ?? []) as string[]).includes(id)) return json(null);
      return json(await storyboard(pid));
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error(body.action, e);
    return json({ error: 'Video service error' }, 502);
  }
});
