// The web pages at cookwithsalt.com. GET ?path=/maria → what the Worker in web/worker.js sends on:
// { status, headers, body or base64 }. (Supabase doesn't serve HTML from its own address.)
// Everyone gets the same as somebody signed out in the app: the `video` function decides which
// recipes there are and how much of each plays; no steps or ingredients leave here.
import Mux from 'npm:@mux/mux-node@15';

import { admin } from '../_shared/admin.ts';
import { FONTS } from '../_shared/fonts.ts';
import { type Answer, creatorPage, frontPage, linkIn, notHere } from '../_shared/page.ts';

const VIDEO = `${Deno.env.get('SUPABASE_URL')}/functions/v1/video`;

type Found =
  | { moved: string }
  | {
      name: string;
      bio: string;
      photo: string | null;
      recipes: { id: string; title: string; paid: boolean; credit: string | null }[];
    };

/** The front page's pictures: moments of the sample creator's own video. The phone shows the first. */
const MOMENTS = [57.4, 40, 52];
async function front() {
  const { data, error } = await admin
    .from('recipes')
    .select('mux_playback_id,credit,profiles!creator_id!inner(demo)')
    .eq('profiles.demo', true)
    .not('video_ready_at', 'is', null)
    .order('posted_at')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const pid = data?.mux_playback_id;
  if (!pid) return frontPage({ shots: [], credit: null });
  const mux = new Mux({
    tokenId: Deno.env.get('MUX_TOKEN_ID'),
    tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
    jwtSigningKey: Deno.env.get('MUX_SIGNING_KEY_ID'),
    jwtPrivateKey: Deno.env.get('MUX_SIGNING_KEY_PRIVATE'),
  });
  const shots = await Promise.all(
    MOMENTS.map(async (time) => {
      const token = await mux.jwt.signPlaybackId(pid, {
        type: 'thumbnail',
        expiration: '7d',
        params: { time: String(time), width: '1200' },
      });
      return `https://image.mux.com/${pid}/thumbnail.jpg?token=${token}`;
    }),
  );
  return frontPage({ shots, credit: data.credit });
}

async function answer(path: string): Promise<Answer> {
  const font = /^\/_\/([a-z0-9-]+)\.woff2$/.exec(path)?.[1];
  if (font && Object.hasOwn(FONTS, font))
    return {
      status: 200,
      headers: {
        'content-type': 'font/woff2',
        'cache-control': 'public, max-age=31536000, immutable',
      },
      base64: FONTS[font],
    };
  if (path === '/robots.txt')
    return {
      status: 200,
      headers: { 'content-type': 'text/plain', 'cache-control': 'public, max-age=3600' },
      body: 'User-agent: *\nAllow: /\n',
    };

  if (path === '/') return front();

  const link = linkIn(path);
  if (!link) return notHere();
  const { data, error } = await admin.rpc('link_page', { wanted: link });
  if (error) throw error;
  const found = data as Found | null;
  if (!found) return notHere();
  // Not for good: they can go back to it.
  if ('moved' in found)
    return {
      status: 302,
      headers: { location: `/${found.moved}`, 'cache-control': 'public, max-age=60' },
    };

  const ids = found.recipes.map((r) => r.id);
  const played = ids.length
    ? await fetch(VIDEO, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'play', ids }),
      })
    : null;
  if (played && !played.ok) throw new Error(`video answered ${played.status}`);
  const media: Record<string, { stream: string; poster: string }> = played
    ? await played.json()
    : {};
  return creatorPage({
    ...{ link, name: found.name, bio: found.bio, photo: found.photo },
    recipes: found.recipes.flatMap((r) => (media[r.id] ? [{ ...r, ...media[r.id] }] : [])),
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  try {
    return Response.json(await answer(new URL(req.url).searchParams.get('path') ?? '/'));
  } catch (e) {
    console.error('page', (e as Error).message);
    return Response.json({ error: 'Page error' }, { status: 502 });
  }
});
