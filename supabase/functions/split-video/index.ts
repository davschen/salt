// Splits a new recipe's video into steps (_shared/split-video.ts). POST { action, ... }:
//   split  { frames, length, title, written, leftover } → Split: from the phone's small frames,
//          so it doesn't wait for the upload.
//   listen { uploadId, length, steps, written, listed } → { state: 'waiting' } until the video is
//          up and its voiceover written out; then { state: 'heard', steps, differs } once, or
//          { state: 'silent' } when there's nothing to hear. Ask again every few seconds.
// The captions are made only when asked for and deleted once read: anyone who can play a preview
// could otherwise read a paid recipe in them. Nothing the creator wrote or said is logged.
import Mux from 'npm:@mux/mux-node@15';
import { withSupabase } from 'npm:@supabase/server';

import { admin } from '../_shared/admin.ts';
import { askAI, hasAI } from '../_shared/ai.ts';
import { cleanList } from '../_shared/read-recipe.ts';
import {
  cuesOf,
  listen,
  MAX_FRAMES,
  splitVideo,
  type Frame,
  type SplitStep,
  type Written,
} from '../_shared/split-video.ts';

const mux = new Mux({
  tokenId: Deno.env.get('MUX_TOKEN_ID'),
  tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
  jwtSigningKey: Deno.env.get('MUX_SIGNING_KEY_ID'),
  jwtPrivateKey: Deno.env.get('MUX_SIGNING_KEY_PRIVATE'),
});

const json = (body: unknown, status = 200) => Response.json(body, { status });
const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const words = (t: unknown, most: number) => (typeof t === 'string' ? t.slice(0, most) : '');
/** At most 40 steps, each with its words and ingredients. */
const stepsIn = (raw: unknown): (Written & Record<string, unknown>)[] =>
  (Array.isArray(raw) ? raw : []).slice(0, 40).map((s) => ({
    ...s,
    text: words(s?.text, 500),
    ingredients: cleanList(s?.ingredients, null, true),
  }));

async function heard(userId: string, body: Record<string, unknown>) {
  const { asset_id: assetId } = await mux.video.uploads.retrieve(String(body.uploadId));
  if (!assetId) return json({ state: 'waiting' });
  const asset = await mux.video.assets.retrieve(assetId);
  if (asset.passthrough !== userId) return json({ error: 'Not your upload' }, 403);
  const { data: used, error } = await admin
    .from('recipes')
    .select('id')
    .eq('mux_asset_id', assetId)
    .limit(1);
  if (error) throw error;
  // Published already: too late to change anything, and captions mustn't come back.
  if (used.length || asset.status === 'errored') return json({ state: 'silent' });
  if (asset.status !== 'ready') return json({ state: 'waiting' });

  const captions = asset.tracks?.find((t) => t.type === 'text');
  if (!captions?.id) {
    const sound = asset.tracks?.find((t) => t.type === 'audio');
    if (!sound?.id) return json({ state: 'silent' });
    await mux.video.assets.generateSubtitles(assetId, sound.id, {
      generated_subtitles: [{ language_code: 'auto', name: 'Voiceover' }],
    });
    return json({ state: 'waiting' });
  }
  if (captions.status === 'preparing') return json({ state: 'waiting' });
  let cues: ReturnType<typeof cuesOf> = [];
  try {
    const playback = asset.playback_ids?.find((p) => p.policy === 'signed')?.id;
    if (captions.status === 'ready' && playback) {
      const token = await mux.jwt.signPlaybackId(playback, { type: 'video', expiration: '5m' });
      const answer = await fetch(
        `https://stream.mux.com/${playback}/text/${captions.id}.vtt?token=${token}`,
      );
      if (!answer.ok) throw new Error(`captions ${answer.status}`);
      cues = cuesOf(await answer.text());
    }
  } finally {
    await mux.video.assets.deleteTrack(assetId, captions.id);
  }
  if (!cues.length) return json({ state: 'silent' });
  const steps = stepsIn(body.steps).map((s): SplitStep => ({
    ...{ text: s.text, ingredients: s.ingredients, sure: true },
    start: isNumber(s.start) ? s.start : 0,
  }));
  const { steps: now, differs } = await listen(
    {
      ...{ steps, length: Number(body.length) },
      ...{ written: body.written === true, listed: body.listed === true },
    },
    cues,
    askAI,
  );
  return json({ state: 'heard', steps: now, differs });
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    const userId = ctx.userClaims?.id;
    if (!userId) return json({ error: 'Sign in first' }, 401);
    if (!hasAI()) return json({ error: 'Not available' }, 503);
    const body = await req.json().catch(() => ({}));
    if (!isNumber(body.length) || body.length <= 0) return json({ error: 'How long is it?' }, 400);
    try {
      if (body.action === 'listen') return await heard(userId, body);
      if (body.action !== 'split') return json({ error: 'Unknown action' }, 400);
      const frames: Frame[] = (Array.isArray(body.frames) ? body.frames : []).filter(
        (f: Partial<Frame> | null) =>
          isNumber(f?.time) && typeof f?.jpeg === 'string' && f.jpeg.length < 100_000,
      );
      if (!frames.length || frames.length > MAX_FRAMES)
        return json({ error: 'Send the video’s frames' }, 400);
      const began = Date.now();
      const split = await splitVideo(
        {
          ...{ frames, length: body.length, title: words(body.title, 100) },
          written: stepsIn(body.written).filter((w) => w.text.trim()),
          leftover: cleanList(body.leftover, null),
        },
        askAI,
      );
      console.log(
        'split',
        frames.length,
        'frames',
        split.steps.length,
        'steps',
        Date.now() - began,
      );
      return json(split);
    } catch (e) {
      console.error('split-video', body.action, (e as Error).message);
      return json({ error: 'Couldn’t split it' }, 502);
    }
  }),
};
