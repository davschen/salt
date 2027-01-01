// The web pages at cookwithsalt.com. GET ?path=/maria → what the Worker in web/worker.js sends on:
// { status, headers, body or base64 }. (Supabase doesn't serve HTML from its own address.)
// Everyone gets the same as somebody signed out in the app: the `video` function decides which
// recipes there are and how much of each plays; no steps or ingredients leave here, but the front page's (SHOWN).
import Mux from 'npm:@mux/mux-node@15.5.1';

import { admin } from '../_shared/admin.ts';
import { CARD, CARD_PATH } from '../_shared/card.ts';
import { HEAD_PATH } from '../_shared/email.ts';
import { HEAD } from '../_shared/mail-head.ts';
import { FONTS } from '../_shared/fonts.ts';
import { frontPage } from '../_shared/front.ts';
import {
  type Answer,
  appLinks,
  creatorPage,
  joinedPage,
  managePage,
  subscriptionsPage,
  linkIn,
  notHere,
  onlyNow,
} from '../_shared/page.ts';
import { playLinks } from '../_shared/play.ts';
import { CLIPS } from '../_shared/site.ts';
import { STILLS } from '../_shared/stills.ts';
import { textPage } from '../_shared/text-page.ts';
import { trialDaysFor } from '../_shared/pricing.ts';
import { COPY, stripe } from '../_shared/stripe.ts';
import { arrive } from '../_shared/web-join.ts';
import { WORDS } from '../_shared/words.ts';

/** A preview's picture, the head of our emails, and the front page's steps before they move. */
const PICTURES: Record<string, { type: string; base64: string }> = {
  [CARD_PATH]: { type: 'image/jpeg', base64: CARD },
  [HEAD_PATH]: { type: 'image/png', base64: HEAD },
  ...Object.fromEntries(STILLS.map((s) => [s.path, { type: 'image/jpeg', base64: s.base64 }])),
};
const VIDEO = `${Deno.env.get('SUPABASE_URL')}/functions/v1/video`;

/** Signs links to videos and pictures; it can't change anything at Mux by itself. */
const signer = () =>
  new Mux({
    tokenId: Deno.env.get('MUX_TOKEN_ID'),
    tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
    jwtSigningKey: Deno.env.get('MUX_SIGNING_KEY_ID'),
    jwtPrivateKey: Deno.env.get('MUX_SIGNING_KEY_PRIVATE'),
  });

type Found =
  | { moved: string }
  | {
      id: string;
      link: string;
      cents: number;
      trial: number;
      /** Stripe can pay them. */
      ready: boolean;
      name: string;
      bio: string;
      photo: string | null;
      recipes: { id: string; title: string; paid: boolean; credit: string | null }[];
    };

/**
 * The recipe on the front page: Maria's kitchen's chicken cutlet, until the owner has filmed one. **The only one
 * whose steps, ingredients and whole video leave the server without an account.** By its id, and only while it's
 * the sample creator's, so no real creator's recipe can ever be this one by mistake.
 */
const SHOWN = 'e1d72026-7307-a5d4-1484-9387f5c7a8b1';
/** Lee Kum Kee's video is silent. */
const SOUND = false;
/** Pictures in the strip that salt cuts, shared out by how long each step lasts. */
const STRIP = 9;
/** Its links are good for a day; made again after an hour. */
let made: { at: number; page: Promise<Answer> } | null = null;
const front = () => {
  if (!made || Date.now() - made.at > 3_600_000) made = { at: Date.now(), page: makeFront() };
  return made.page.catch((e) => {
    made = null;
    throw e;
  });
};
async function makeFront() {
  const { data, error } = await admin
    .from('recipes')
    .select(
      'mux_playback_id,credit,duration,intro,profiles!creator_id!inner(demo),chapters(position,start,text,ingredients)',
    )
    .eq('id', SHOWN)
    .eq('profiles.demo', true)
    .not('video_ready_at', 'is', null)
    .is('taken_down_at', null)
    .order('position', { referencedTable: 'chapters' })
    .maybeSingle();
  if (error) throw error;
  const pid = data?.mux_playback_id;
  if (!pid) return frontPage(null);
  const mux = signer();
  const still = async (time: number, width: number) => {
    const token = await mux.jwt.signPlaybackId(pid, {
      type: 'thumbnail',
      expiration: '7d',
      params: { time: time.toFixed(2), width: String(width) },
    });
    return `https://image.mux.com/${pid}/thumbnail.jpg?token=${token}`;
  };
  // The intro is what it'll look like, not a step.
  const parts = data.chapters.slice(data.intro ? 1 : 0);
  // Other steps than the clips show: better none than the wrong ones.
  if (parts.length !== CLIPS.length) return frontPage(null);
  const whole = data.duration - parts[0].start;
  const steps = await Promise.all(
    parts.map(async (c, i) => {
      const end = parts[i + 1]?.start ?? data.duration;
      const long = end - c.start;
      const pictures = Math.max(1, Math.round((STRIP * long) / whole));
      return {
        ...{ text: c.text, start: c.start, end },
        strip: await Promise.all(
          Array.from({ length: pictures }, (_, k) =>
            still(c.start + ((k + 0.5) / pictures) * long, 240),
          ),
        ),
        // From its middle: a step's first moment is often an empty pan.
        picture: await still(c.start + long / 2, 240),
        ingredients: c.ingredients,
        ...{ clip: CLIPS[i], still: STILLS[i].path },
      };
    }),
  );
  return frontPage({
    ...{ sound: SOUND, credit: data.credit, steps },
  });
}

const MANAGE = `${Deno.env.get('SUPABASE_URL')}/functions/v1/manage`;
const JOIN = `${Deno.env.get('SUPABASE_URL')}/functions/v1/join`;
/** Salt's number at the App Store (a setting, not a secret). Without it no page offers the app. */
const APP_STORE = /^\d{5,15}$/.exec(Deno.env.get('APP_STORE_ID') ?? '')?.[0];
/** What Subscribe costs here, or undefined when it can't be real: strangers never meet a checkout with test money. */
async function offerFor(found: Extract<Found, { name: string }>, token?: string) {
  if (!(token ? found.ready || COPY === 'test' : found.ready && COPY === 'real')) return undefined;
  const { data: state } = await admin.rpc('payments_state');
  if (state !== 'open' || !stripe) return undefined;
  const { cents, trial, link } = found;
  return { cents, trial: trialDaysFor(trial, false), who: token ? { preview: token } : { link } };
}

/** Where Stripe sends somebody after paying on the web. What became of it is asked at Stripe, not in our table. */
async function joined(id: string): Promise<Answer> {
  if (!stripe) return onlyNow(await notHere());
  const session = await stripe.checkout.sessions
    .retrieve(id, { expand: ['subscription'] })
    .catch((e) => {
      if (e.code === 'resource_missing') return null;
      throw e;
    });
  const sub = session?.subscription;
  const what = sub && typeof sub === 'object' ? await arrive(stripe, admin, sub) : null;
  return onlyNow(await (what ? joinedPage(what, APP_STORE) : notHere()));
}

/**
 * Somebody's look at their own page (`my_page`, good for an hour): as a stranger will see it, with the recipes that aren't on the web
 * too. Never kept by a browser or the Worker, and without a picture for whoever it's sent to.
 */
async function preview(token: string): Promise<Answer> {
  const { data, error } = await admin.rpc('preview_page', { token });
  if (error) throw error;
  if (!data) return onlyNow(await notHere());
  const found = data as Extract<Found, { name: string }>;
  const { data: rows, error: unread } = await admin
    .from('recipes')
    .select('id,duration,cover_at,mux_playback_id')
    .in(
      'id',
      found.recipes.map((r) => r.id),
    );
  if (unread) throw unread;
  const mux = signer();
  const recipes = await Promise.all(
    found.recipes.map(async (r) => {
      const row = rows.find((x) => x.id === r.id);
      return row?.mux_playback_id ? [{ ...r, ...(await playLinks(mux, row, !r.paid)) }] : [];
    }),
  );
  const { link, name, bio, photo } = found;
  const offer = await offerFor(found, token);
  return onlyNow(
    await creatorPage(
      { link, name, bio, photo, recipes: recipes.flat(), offer, app: APP_STORE },
      false,
      JOIN,
    ),
  );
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
  if (Object.hasOwn(PICTURES, path))
    return {
      status: 200,
      headers: {
        'content-type': PICTURES[path].type,
        'cache-control': 'public, max-age=31536000, immutable',
      },
      base64: PICTURES[path].base64,
    };
  // Links to a creator open the app, once there is one: Apple reads this. Not before the owner has an Apple team.
  const team = Deno.env.get('APPLE_TEAM_ID');
  if (path === '/.well-known/apple-app-site-association' && team)
    return {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' },
      body: JSON.stringify(appLinks(team)),
    };
  if (path === '/robots.txt')
    return {
      status: 200,
      headers: { 'content-type': 'text/plain', 'cache-control': 'public, max-age=3600' },
      body: 'User-agent: *\nAllow: /\n',
    };

  if (path === '/') return front();

  const token = /^\/_\/preview\/([0-9a-f]{64})$/.exec(path)?.[1];
  if (token) return preview(token);
  const paid = /^\/_\/in\/(cs_(?:test|live)_[A-Za-z0-9]{10,200})$/.exec(path)?.[1];
  if (paid) return joined(paid);
  if (path === '/subscriptions') return subscriptionsPage(MANAGE);
  if (/^\/_\/manage\/[0-9a-f]{64}$/.test(path)) return onlyNow(await managePage(MANAGE));

  const link = linkIn(path);
  if (!link) return notHere();
  if (Object.hasOwn(WORDS, link)) return textPage(link, WORDS[link]);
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
  const page = {
    ...{ link, name: found.name, bio: found.bio, photo: found.photo },
    offer: await offerFor(found),
    app: APP_STORE,
    recipes: found.recipes.flatMap((r) => (media[r.id] ? [{ ...r, ...media[r.id] }] : [])),
  };
  return creatorPage(page, true, JOIN);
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
