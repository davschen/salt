import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, FileMode, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { fetch } from 'expo/fetch';
import { AppState } from 'react-native';

import type { RecipeLine } from '../../supabase/functions/_shared/read-recipe';
import { FUNCTIONS, FUNCTIONS_TOO, db, must, myId, KEY } from './backend';
import { errorText, logEvent } from './log';
import { PUSH_TOKEN, useMe } from './me';
import { CodeFirst, failure, Full, Gone, Limited, Refused, Stopped } from './limit';
import { goesOn } from './online';
import { heldMedia, whenReady } from './ready';
import {
  eachOnce,
  type MadePage,
  type NewComment,
  type NewRecipe,
  type NewsPage,
  type SavedRecipe,
  type Storyboard,
  type TimingNotes,
} from './recipes';
import { send } from './send';
import { newTrip, type Line, type Trip, type Try } from './trip';
import type {
  Chapter,
  Comment,
  Cook,
  Creator,
  Growth,
  ToFollow,
  Recipe,
  SearchResults,
  Subscriber,
  ImportResult,
  Timing,
  Cue,
  NewReport,
  PayoutSession,
  News,
  Page,
  Reported,
  Settle,
  TakenDown,
} from './types';
import type { Seen } from '../../supabase/functions/_shared/look';
import { pack, PACKED } from '../../supabase/functions/_shared/pictures';
import type { Placed, Placing } from '../../supabase/functions/_shared/place';
import type { Half, Halves } from '../../supabase/functions/_shared/rework';
import type { SplitLine, Video } from '../../supabase/functions/_shared/split-stream';

/**
 * The same functions as recipes.ts, answered by Supabase. Paid steps simply don't come back
 * unless the database's access rules allow them (intro chapter is always free).
 */
type ProfileRow = {
  id: string;
  name: string;
  bio: string;
  price_cents: number;
  trial_days?: number;
  photo_url: string | null;
  link?: string | null;
  subscribers_count: number;
  created_at?: string;
};
type MyTerms = { fee_percent: number; fee_until: string | null; email_on_publish: boolean };
type RecipeRow = {
  id: string;
  title: string;
  description: string;
  access: Recipe['access'];
  pick: boolean;
  serves: number;
  intro: boolean;
  mux_playback_id: string | null;
  credit: string | null;
  taken_down_reason: string | null;
  duration: number;
  likes_count: number;
  calendar_count: number;
  cooks_count: number;
  posted_at: string;
  cover_at: number | null;
  covers: number[] | null;
  creator: ProfileRow;
  chapters: (Chapter & { position: number })[];
};

const PROFILE = 'id,name,bio,price_cents,trial_days,photo_url,link,subscribers_count,created_at';
const RECIPE = `id,title,description,access,pick,serves,intro,mux_playback_id,credit,taken_down_reason,duration,likes_count,calendar_count,cooks_count,posted_at,cover_at,covers,creator:profiles!creator_id(${PROFILE}),chapters(position,start,text,ingredients,timing)`;

const toCreator = (p: ProfileRow): Creator => ({
  id: p.id,
  name: p.name,
  bio: p.bio,
  photo: p.photo_url ?? undefined,
  link: p.link ?? undefined,
  price: p.price_cents / 100,
  trialDays: p.trial_days ?? 0,
  subscribers: p.subscribers_count,
  joined: p.created_at,
});

async function video<T>(body: object): Promise<T> {
  const { data, error } = await db().functions.invoke<T>('video', { body });
  if (error) {
    const status = (error as { context?: Response }).context?.status;
    if (status === 429) throw new Limited();
    if (status === 507) throw new Full();
    // The server's own words when it sent some, not just "non-2xx status code".
    const said = await (error as { context?: Response }).context
      ?.json()
      .then((b: { error?: string }) => b.error)
      .catch(() => undefined);
    throw said ? new Refused(said, status ?? 0) : error;
  }
  return data as T;
}

/** The like count excludes your own like: screens add it from your live state. */
function toRecipe(r: RecipeRow): Recipe {
  const me = useMe.getState();
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    creator: toCreator(r.creator),
    access: r.access,
    pick: r.pick,
    postedAt: r.posted_at,
    likes: r.likes_count - Number(me.liked.includes(r.id)),
    onCalendars: r.calendar_count ?? 0,
    cookCount: r.cooks_count,
    serves: r.serves,
    intro: r.intro,
    chapters: [...r.chapters]
      .sort((a, b) => a.position - b.position)
      .map(({ start, text, ingredients, timing }) => ({ start, text, ingredients, timing })),
    coverAt: r.cover_at ?? undefined,
    covers: r.covers ?? undefined,
    credit: r.credit ?? undefined,
    takenDown: r.taken_down_reason ?? undefined,
    media: {
      uri: undefined,
      duration: r.duration,
    },
  };
}

const recipes = () =>
  db()
    .from('recipes')
    .select(RECIPE, { count: 'exact' })
    .order('posted_at', { ascending: false })
    .order('id', { ascending: false });

type Answer = { data: unknown; error: { message: string } | null; count?: number | null };

/** Recipes, with short-lived signed Mux links for those that have a video (a preview only if locked). */
const list = async (query: PromiseLike<Answer>) => (await listed(query)).recipes;

/** Those, whether there may be more, and how many there are in all. */
async function listed(query: PromiseLike<Answer>, most = Infinity) {
  const answer = await query;
  let rows = must(answer as { data: RecipeRow[] | null; error: Answer['error'] });
  const last = rows.length === most ? rows.at(-1) : undefined;
  // A recipe whose video is still uploading shows only to its creator.
  const me = (await db().auth.getSession()).data.session?.user.id;
  rows = rows.filter((r) => r.mux_playback_id || r.creator.id === me);
  const withVideo = rows.filter((r) => r.mux_playback_id).map((r) => r.id);
  const links =
    (withVideo.length
      ? await video<Record<string, { stream?: string; poster: string }>>({
          action: 'play',
          ids: withVideo,
        }).catch(() => null)
      : null) ?? null;
  const recipes = rows.map((r) => {
    const recipe = toRecipe(r);
    const its = links?.[r.id];
    // Just posted: the copy on this phone until the video is ready, which we look for.
    if (links && !its && r.mux_playback_id && r.creator.id === me) void videoReady(r.id);
    const { uri, poster } = its ? { uri: its.stream, poster: its.poster } : (heldMedia(r.id) ?? {});
    return { ...recipe, media: { ...recipe.media, uri, poster } };
  });
  // Where the next page starts: after this one. Not a place in the list, which moves as people post.
  const next = last ? `${last.posted_at}|${last.id}` : null;
  return { recipes, next, total: answer.count ?? recipes.length };
}

/** How many recipes come at a time. */
const PAGE = 20;
/** Only those after the page that ended here. */
const after = (from: string) => {
  const [at, id] = from.split('|');
  return `posted_at.lt."${at}",and(posted_at.eq."${at}",id.lt.${id})`;
};

/** Home: everything, newest first. */
export async function getFeed(from: string | null = null): Promise<Page> {
  const page = recipes().limit(PAGE);
  return listed(from ? page.or(after(from)) : page, PAGE);
}

/** Once a video you posted can play, for you and everyone else. */
export const videoReady = (id: string) =>
  whenReady(
    id,
    async () =>
      (await video<Record<string, { poster?: string }>>({ action: 'play', ids: [id] }))[id],
  );

export async function getRecipe(id: string): Promise<Recipe> {
  const [recipe] = await list(recipes().eq('id', id));
  if (!recipe) throw new Gone(`No recipe with id ${id}`);
  return recipe;
}

export async function getRecipes(ids: string[]): Promise<Recipe[]> {
  if (!ids.length) return [];
  const found = await list(recipes().in('id', ids));
  return ids.flatMap((id) => found.filter((r) => r.id === id));
}

/** Your own comes with your terms with salt, which nobody else gets. */
export async function getCreator(id: string): Promise<Creator> {
  const [profile, paid, terms] = await Promise.all([
    db().from('profiles').select(PROFILE).eq('id', id).maybeSingle(),
    db().from('recipes').select('id').eq('creator_id', id).eq('access', 'paid').limit(1),
    id === useMe.getState().id ? db().rpc('my_terms') : null,
  ]);
  const row = must(profile);
  if (!row) throw new Gone(`No creator with id ${id}`);
  const mine = terms && (must(terms) as MyTerms | null);
  return {
    ...toCreator(row as ProfileRow),
    hasPaid: Boolean(must(paid).length),
    ...(mine && {
      feePercent: mine.fee_percent,
      feeUntil: mine.fee_until,
      emailOnPublish: mine.email_on_publish,
    }),
  };
}

export async function getCreatorRecipes(
  creatorId: string,
  from: string | null = null,
): Promise<Page & { total: number }> {
  const theirs = recipes().eq('creator_id', creatorId).limit(PAGE);
  return listed(from ? theirs.or(after(from)) : theirs, PAGE);
}

export async function search(
  query: string,
  from: string | null = null,
): Promise<SearchResults & Page> {
  const q = query.trim();
  if (!q) return { recipes: [], creators: [], next: null };
  // Every match, newest first; `from` is how many you've had.
  const ids = must(await db().rpc('search_recipes', { q })) as string[];
  const at = Number(from ?? 0);
  const next = at + PAGE < ids.length ? String(at + PAGE) : null;
  const some = await getRecipes(ids.slice(at, at + PAGE));
  if (from) return { recipes: some, creators: [], next };
  const people = must(
    await db().from('profiles').select(PROFILE).ilike('name', `%${q}%`).limit(20),
  ) as ProfileRow[];
  // Only people who have posted count as creators.
  const posting = people.length
    ? (must(
        await db()
          .from('recipes')
          .select('creator_id')
          .in(
            'creator_id',
            people.map((p) => p.id),
          ),
      ) as { creator_id: string }[])
    : [];
  return {
    ...{ recipes: some, next },
    creators: people.filter((p) => posting.some((r) => r.creator_id === p.id)).map(toCreator),
  };
}

/**
 * For Stripe's sign-up inside the app: a secret that works once, and salt's publishable key. Null
 * when there's nothing to set up, or it can't be had: then `setUpPayouts` opens Stripe's own page.
 * `manage`: for their payouts and bank account instead (`ConnectPayouts`); throws `CodeFirst` when they haven't typed
 * a sign-in code in the last ten minutes.
 */
export async function payoutSession(manage = false): Promise<PayoutSession | null> {
  const { data, error } = await db().functions.invoke<Partial<PayoutSession>>('payouts', {
    body: { embed: true, manage },
  });
  if (manage && error?.context?.status === 401) {
    const why = await error.context.json().catch(() => null);
    const email = (await db().auth.getSession()).data.session?.user.email;
    if (why?.code && email) throw new CodeFirst(email);
  }
  if (error) throw error;
  return data?.secret && data.key ? { secret: data.secret, key: data.key } : null;
}

/** Reports a recipe, comment or person to salt. They aren't told. */
export async function sendReport({ kind, id, reason, note }: NewReport) {
  must(await db().rpc('send_report', { kind, target: id, reason, note }));
}

/** Stills of these recipes, for those that have one. */
const postersOf = async (ids: string[]) =>
  (ids.length
    ? await video<Record<string, { poster?: string }>>({ action: 'play', ids }).catch(() => null)
    : null) ?? {};

async function reported<R extends Reported>(from: 'open_reports' | 'taken_down'): Promise<R[]> {
  const found = must(await db().rpc(from)) as R[];
  const posters = await postersOf(found.flatMap((r) => (r.kind === 'recipe' ? r.id : [])));
  return found.map((r) => ({
    ...{ ...r, recipeId: r.recipeId ?? undefined },
    poster: r.kind === 'photo' ? madeUri(r.by.id, r.id) : posters[r.id]?.poster,
  }));
}

/** Creators with something to watch: salt's picks first, then who posted last. Not you. */
export async function getCreatorsToFollow(): Promise<ToFollow[]> {
  const list = must(await db().rpc('creators_to_follow')) as { id: string; recipes: number }[];
  if (!list.length) return [];
  const ids = list.map((c) => c.id);
  const rows = must(await db().from('profiles').select(PROFILE).in('id', ids)) as ProfileRow[];
  const people = new Map(rows.map((p) => [p.id, toCreator(p)]));
  return list.flatMap(({ id, recipes }) => {
    const creator = people.get(id);
    return creator ? { creator, recipes } : [];
  });
}

/** Where your subscribers came from since then, and how many cancelled. */
export async function getGrowth(since: string): Promise<Growth> {
  const growth = must(await db().rpc('my_growth', { since })) as Growth;
  const posters = await postersOf(growth.recipes.map((r) => r.id));
  return {
    ...growth,
    recipes: growth.recipes.map((r) => ({ ...r, poster: posters[r.id]?.poster })),
  };
}

/** What's reported and not dealt with, newest first. Refused unless you run salt. */
export const getReports = () => reported('open_reports');

/** What you took down, newest first. Refused unless you run salt. */
export const getTakenDown = () => reported<TakenDown>('taken_down');

/** How much news comes at a time. */
const NEWS = 20;
/** What salt tells you about, newest first. `from`: when the last one you have was. */
export async function getNews(from: string | null = null): Promise<NewsPage> {
  const found = must(await db().rpc('my_news', { before: from, most: NEWS })) as News[];
  const ids = [...new Set(found.flatMap((n) => n.recipe?.id ?? []))];
  const posters = await postersOf(ids);
  const news = found.map(({ person, recipe, commentId, text, step, amount, ...n }) => ({
    ...{ ...n, person: person ?? undefined, commentId: commentId ?? undefined },
    ...{ text: text ?? undefined, step: step ?? undefined, amount: amount ?? undefined },
    recipe: recipe ? { ...recipe, poster: posters[recipe.id]?.poster } : undefined,
  }));
  return { news, next: found.length === NEWS ? found.at(-1)!.at : null };
}
export const hasNews = async () => must(await db().rpc('has_news')) as boolean;
export async function markNewsSeen() {
  must(await db().rpc('mark_news_seen'));
}

/** Tells this phone about news from now on, until you sign out. */
export async function savePushToken(token: string) {
  must(await db().rpc('save_push_token', { token }));
  await AsyncStorage.setItem(PUSH_TOKEN, token);
}

/** Deals with everything reported about one thing. Refused unless you run salt. */
export async function settleReport(settle: Settle) {
  const { error } = await db().functions.invoke('safety', { body: { settle } });
  if (error) throw error;
}

/** Imports your Substack paid subscriber list (the 90-day bridge). */
export async function importSubstack(csv: string): Promise<ImportResult> {
  const { data, error } = await db().functions.invoke<ImportResult>('import-substack', {
    body: { csv },
  });
  if (error) {
    // The server says why (no paying rows, payouts not set up) in its answer.
    const said = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(said?.error ?? error.message);
  }
  return data!;
}

/** Each step's timing, read from the captions; null when that didn't work, for now. Never throws. */
export async function readTiming(
  title: string,
  texts: string[],
  notes: TimingNotes,
): Promise<(Timing | null)[] | null> {
  const { data, error } = await db()
    .functions.invoke<{ timing: (Timing | null)[]; failed?: boolean }>('timing', {
      body: { title, chapters: texts, notes },
    })
    .catch((e: unknown) => ({ data: null, error: e }));
  // Publishing goes on without it, so nobody would notice otherwise.
  if (error) logEvent('error', 'timing', errorText(error));
  if (data?.failed) logEvent('error', 'timing', 'the words give times, none were read');
  return data?.timing?.length === texts.length && !data.failed ? data.timing : null;
}

/**
 * Asks a function that answers bit by bit, handing over each line as it comes. Throws when it
 * can't be reached; an answer cut short just ends without its last line.
 */
async function stream<Line>(
  name: string,
  body: unknown,
  onLine: (line: Line) => void,
  signal: AbortSignal,
): Promise<void> {
  const { data } = await db().auth.getSession();
  if (!data.session) throw new Error('Sign in first');
  const answer = await fetch(`${FUNCTIONS}/${name}`, {
    method: 'POST',
    headers: {
      apikey: KEY,
      authorization: `Bearer ${data.session.access_token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!answer.ok || !answer.body) throw failure(name, answer.status);
  const reader = answer.body.getReader();
  const decoder = new TextDecoder();
  let left = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (value) left += decoder.decode(value, { stream: true });
    const lines = left.split('\n');
    left = lines.pop() ?? '';
    for (const line of lines) if (line.trim()) onLine(JSON.parse(line) as Line);
    if (done) return;
  }
}

/** Has the server read a pasted recipe. */
export const readRecipe = (text: string, onLine: (line: RecipeLine) => void, signal: AbortSignal) =>
  stream('read-recipe', { text }, onLine, signal);

/** Which of these pictures show the dish off best, by place, the best first. */
export async function pickCover(pictures: string[]): Promise<number[]> {
  const { data, error } = await db().functions.invoke<{ best: number[] }>('cover', {
    ...{ body: { pictures }, timeout: 40_000 },
  });
  if (error) throw error;
  return data!.best;
}

/** Salt's picks for the thumbnail of a recipe you've posted, the best first; made now if it has none. */
export const getCovers = async (recipeId: string) =>
  (await video<{ covers: number[] }>({ action: 'covers', recipeId })).covers;

type Asking<T> = Parameters<Trip['go']>[0] & {
  /** Made when its turn comes. */
  body: (t: Try) => { data: string | Uint8Array<ArrayBuffer>; type: string };
  /** What to do with an answer, afresh for each try. `read` throws when it isn't whole: then it's asked again. */
  answer: () => { onText?: (all: string) => void; read: (all: string) => T };
};
/** Asks one of our functions something big, over a connection that may be weak (`trip.ts`). */
const ask = <T>(trip: Trip, name: string, asking: Asking<T>): Promise<T> =>
  trip.go(asking, async (t) => {
    const { data } = await db().auth.getSession();
    if (!data.session) throw new Refused('Sign in first', 401);
    const body = asking.body(t);
    const { onText, read } = asking.answer();
    const at = t.n % 2 ? FUNCTIONS_TOO : FUNCTIONS;
    const { status, text } = await send(
      `${at}/${name}`,
      {
        headers: {
          apikey: KEY,
          authorization: `Bearer ${data.session.access_token}`,
          'content-type': body.type,
        },
        ...{ body: body.data, onText },
      },
      t,
    );
    if (status >= 300) throw failure(name, status);
    return read(text);
  });
type Picture = { time: number; jpeg: string };
const sizeOf = (pictures: Picture[]) => pictures.reduce((n, p) => n + p.jpeg.length, 0);
/** On a weak connection the pictures go as they are, a quarter less than as text. */
const packed = (asked: { frames: Picture[] }, weak: boolean) =>
  weak
    ? { data: pack(asked), type: PACKED }
    : { data: JSON.stringify(asked), type: 'application/json' };

/**
 * What a part of the video shows: the words on screen, and what the hands do. On a slow connection every other picture does.
 */
export function lookAt(frames: Picture[], trip = newTrip()): Promise<Seen[]> {
  const body = ({ weak, slow }: Try) =>
    packed({ frames: slow ? frames.filter((_, i) => i % 2 === 0) : frames }, weak);
  const read = (text: string) => (JSON.parse(text) as { seen: Seen[] }).seen;
  return ask(trip, 'look', {
    ...{ size: sizeOf(frames), order: 1, body, answer: () => ({ read }) },
    think: [12_000, 25_000],
  });
}

/** Splits a video into steps from small frames of it, what's said, what's seen and your recipe. */
export function splitVideo(
  video: Video,
  onLine: (line: SplitLine) => void,
  signal: AbortSignal,
  trip = newTrip(),
): Promise<void> {
  const body = ({ weak }: Try) => packed(video, weak);
  const answer = () => {
    let [from, last] = [0, ''];
    const onText = (all: string) => {
      const end = all.lastIndexOf('\n') + 1;
      const lines = all.slice(from, end).split('\n');
      from = end;
      for (const text of lines) {
        if (!text.trim() || signal.aborted) continue;
        const line = JSON.parse(text) as SplitLine;
        last = line.type;
        onLine(line);
      }
    };
    const read = (all: string) => {
      onText(all);
      if (last !== 'done' && last !== 'failed') throw new Error('Cut short');
    };
    return { onText, read };
  };
  return ask(trip, 'split-video', {
    ...{ size: sizeOf(video.frames), order: 2, body, answer, signal },
    think: [15_000, 30_000],
  });
}

async function rework<Answer>(body: Record<string, unknown>): Promise<Answer> {
  const { data, error } = await db().functions.invoke<Answer>('rework', { body, timeout: 40_000 });
  if (error) throw error;
  return data!;
}

/** Two steps' words as one instruction; '' when they're better left as they are. */
export const mergeWords = async (merge: [string, string]) =>
  (await rework<{ text: string }>({ merge })).text;

/** What happens in each half of a split step; null when that couldn't be told. */
export async function splitWords(split: Halves): Promise<[Half, Half] | null> {
  const { halves, count } = await rework<{ halves: [Half, Half] | null; count: number }>({ split });
  // It goes by their place in the list: only good if the server kept them all.
  return count === split.ingredients.length ? halves : null;
}

/** A pasted recipe's ingredients on the steps that use them. Throws when that didn't work out. */
export async function placeIngredients(place: Placing): Promise<Placed> {
  const { placed, count } = await rework<{ placed: Placed | null; count: number }>({ place });
  if (!placed || count !== place.ingredients.length) throw new Error('No places for them');
  return placed;
}

/** What's said in a new recipe's video, from its sound (an .aac file). */
export const hearSound = (sound: Uint8Array<ArrayBuffer>, trip = newTrip()): Promise<Cue[]> =>
  ask(trip, 'hear', {
    body: () => ({ data: sound, type: 'audio/aac' }),
    answer: () => ({ read: (text) => (JSON.parse(text) as { cues: Cue[] }).cues }),
    ...{ size: sound.length, order: 0, think: [8000, 12_000] },
  });

/** Emails your subscribers about a recipe you just published (once per recipe). */
export async function notifySubscribers(recipeId: string): Promise<{ sent: number }> {
  const { data, error } = await db().functions.invoke<{ sent: number }>('notify', {
    body: { recipeId },
  });
  if (error) throw error;
  return data ?? { sent: 0 };
}

/** Your own subscribers, from the subscribers server function (it adds their emails). */
export async function getSubscribers(): Promise<Subscriber[]> {
  const { data, error } = await db().functions.invoke<{ subscribers: Subscriber[] }>(
    'subscribers',
    { method: 'GET' },
  );
  if (error) throw error;
  return data?.subscribers ?? [];
}

/** Your subscribers as a CSV file's text. */
export async function getSubscribersCsv(): Promise<string> {
  const { data, error } = await db().functions.invoke<string>('subscribers?format=csv', {
    method: 'GET',
  });
  if (error) throw error;
  return typeof data === 'string' ? data : '';
}

export async function getCooks(recipeId: string): Promise<Cook[]> {
  const rows = must(
    await db()
      .from('cooks')
      .select('user_id,photo,cooked_at,user:profiles(name)')
      .eq('recipe_id', recipeId)
      .order('cooked_at', { ascending: false })
      .limit(1000),
  ) as unknown as { user_id: string; photo: boolean; cooked_at: string; user: { name: string } }[];
  return eachOnce(
    rows.map((c) => ({ id: c.user_id, name: c.user.name, cookedAt: c.cooked_at, photo: c.photo })),
  );
}

export async function markCooked(input: { recipeId: string; name: string }): Promise<string> {
  const { id } = must(
    await db()
      .from('cooks')
      .insert({ recipe_id: input.recipeId, user_id: await myId() })
      .select('id')
      .single(),
  ) as { id: string };
  return id;
}

/** Where a photo is; its name is the cook's own id, which nobody can guess. */
const madeFile = (userId: string, id: string) => `${userId}/${id}.jpg`;
const madeUri = (userId: string, id: string) =>
  db().storage.from('made').getPublicUrl(madeFile(userId, id)).data.publicUrl;

/** Puts up the photo of something you cooked (`markCooked`'s id). Trying again is safe. */
export async function sendPhoto(id: string, uri: string) {
  const uid = await myId();
  // Not Expo's own fetch, which is for the network.
  const body = await (await globalThis.fetch(uri)).arrayBuffer();
  const up = await db()
    .storage.from('made')
    .upload(madeFile(uid, id), body, { contentType: 'image/jpeg' });
  // There already: last time only what comes after it failed.
  const there = (up.error as { statusCode?: string } | null)?.statusCode === '409';
  if (up.error && !there) throw up.error;
  must(await db().rpc('show_photo', { cook: id }));
}

/** Takes a photo away: yours, or one on your own recipe. The server deletes its file. */
export async function removePhoto(id: string) {
  must(await db().rpc('remove_photo', { cook: id }));
}

/** What people made with a recipe: your own first, then everyone else's, each newest first. */
export async function getMade(recipeId: string, from: string | null = null): Promise<MadePage> {
  const me = (await db().auth.getSession()).data.session?.user.id;
  const photos = () =>
    db()
      .from('cooks')
      .select('id,cooked_at,user:profiles!inner(id,name,photo_url)')
      .eq('recipe_id', recipeId)
      .eq('photo', true)
      .order('cooked_at', { ascending: false })
      .order('id', { ascending: false });
  let others = photos().limit(PAGE);
  if (me) others = others.neq('user_id', me);
  if (from) {
    const [at, id] = from.split('|');
    others = others.or(`cooked_at.lt."${at}",and(cooked_at.eq."${at}",id.lt.${id})`);
  }
  const [mine, theirs] = await Promise.all([
    me && !from ? photos().eq('user_id', me).limit(50) : { data: [], error: null },
    others,
  ]);
  type Row = {
    id: string;
    cooked_at: string;
    user: { id: string; name: string; photo_url: string | null };
  };
  const rest = must(theirs) as unknown as Row[];
  const last = rest.length === PAGE ? rest.at(-1) : undefined;
  return {
    made: [...(must(mine) as unknown as Row[]), ...rest].map(({ id, cooked_at, user }) => ({
      ...{ id, at: cooked_at, uri: madeUri(user.id, id), mine: user.id === me },
      who: { id: user.id, name: user.name, photo: user.photo_url ?? undefined },
    })),
    next: last ? `${last.cooked_at}|${last.id}` : null,
  };
}

type CommentRow = {
  [K in 'photo' | 'replyTo' | 'moment' | 'step' | 'text']: Comment[K] | null;
} & Pick<Comment, 'id' | 'userId' | 'name' | 'at'>;
export async function getComments(recipeId: string): Promise<Comment[]> {
  const rows = must(await db().rpc('comments_on', { recipe: recipeId })) as CommentRow[];
  return rows.map(({ id, userId, name, at, photo, replyTo, moment, step, text }) => ({
    ...{ id, userId, name, at, text: text ?? '' },
    ...(photo && { photo }),
    ...(replyTo && { replyTo }),
    ...(moment !== null && { moment }),
    ...(step !== null && { step }),
    ...(text === null && { locked: true as const }),
  }));
}

export async function addComment(input: NewComment) {
  must(
    await db()
      .from('comments')
      .insert({
        ...{ recipe_id: input.recipeId, user_id: await myId(), text: input.text.trim() },
        ...{ reply_to: input.replyTo ?? null, at: input.moment ?? null },
      }),
  );
}

/** Where a video is going, so that it can go on there later. */
export type Address = { id: string; url: string; size: number };
export type Sending = {
  /** 0 to 1. */
  onProgress?: (fraction: number) => void;
  onLine?: (line: Line) => void;
  /** It has an address, to be kept with a draft. */
  onAddress?: (address: Address) => void;
  /** Where it was going before: it goes on from what's there. */
  address?: Address;
  /** What went before it had trouble: in pieces from the start. */
  weak?: boolean;
  signal?: AbortSignal;
};

/**
 * Streams a video file from the phone straight to Mux (any size, never held in memory). After a drop or a stall it asks how much is
 * there and sends the rest, now in pieces: of a cut request only every 10 MB is kept, of a whole one all. Once nothing works it waits, and goes on when the connection does. Resolves with the upload's id, for
 * `attachVideo`.
 */
export async function uploadVideo(uri: string, sending: Sending = {}): Promise<string> {
  const { onProgress, onLine, onAddress, signal } = sending;
  const size = (await FileSystem.getInfoAsync(uri).then((i) => (i.exists ? i.size : 0))) || 0;
  if (!size) throw new Error('The video is missing');
  const began = Date.now();
  let to = sending.address?.size === size ? sending.address : undefined;
  let started = Boolean(to);
  let [from, turnedAway] = [0, 0];
  const trip = newTrip((line) => {
    onLine?.(line);
    if (line.total) onProgress?.(line.sent / line.total);
  });
  const work = async (t: Try) => {
    if (to && started) {
      const there = await howMuch(to, t);
      if (there === 'gone') to = undefined;
      else from = there;
      if (from >= size) return to!.id;
    }
    if (!to) {
      const { id, url } = await video<{ id: string; url: string }>({ action: 'upload' });
      if (t.signal.aborted) throw new Error('Cancelled');
      [to, from] = [{ id, url, size }, 0];
      onAddress?.(to);
    }
    started = true;
    await putFrom(uri, to, from, t, trip.piece, sending.weak || t.weak).catch((e: unknown) => {
      // Its address may be too old: a new one, once.
      if (!(e instanceof Refused) || e.status >= 500 || turnedAway++) throw e;
      to = undefined;
      throw new Error(e.message);
    });
    return to!.id;
  };
  const notes = () => ({ ...trip.notes(), size, ms: Date.now() - began });
  for (;;) {
    try {
      const id = await trip.go({ size, signal, tries: Infinity, think: [10_000, 15_000] }, work);
      trip.over();
      logEvent('info', 'upload', 'sent', notes());
      return id;
    } catch (e) {
      if (signal?.aborted) throw e;
      logEvent('error', 'upload', errorText(e), { ...notes(), from });
      if (!(e instanceof Stopped)) throw e;
    }
    await goesOn();
    if (signal?.aborted) throw new Error('Cancelled');
    trip.again();
  }
}

/** How many of a video's bytes are there, or that its address is gone. */
async function howMuch({ url, size }: Address, t: Try): Promise<number | 'gone'> {
  const headers = { 'content-range': `bytes */${size}` };
  const { status, header } = await send(url, { method: 'PUT', headers, body: '' }, t);
  if (status === 200 || status === 201) return size;
  if (status === 308) return Number(/-(\d+)$/.exec(header('range') ?? '')?.[1] ?? -1) + 1;
  if ([400, 403, 404, 410].includes(status)) return 'gone';
  throw new Refused(`upload ${status}`, status);
}

/**
 * Sends a video from this byte on: in one go, which goes on while the app isn't on screen, or in pieces. Leaving the app, the rest
 * goes in one go: iOS wouldn't let the next piece begin.
 */
async function putFrom(
  uri: string,
  to: Address,
  from: number,
  t: Try,
  piece: () => number,
  pieces: boolean,
) {
  let away = () => {};
  const watch = AppState.addEventListener('change', (state) => state === 'background' && away());
  try {
    while (from < to.size) {
      const end = pieces ? Math.min(from + piece(), to.size) : to.size;
      const left = new AbortController();
      away = () => {
        if (!pieces) return;
        pieces = false;
        left.abort();
      };
      const there = await putPart(uri, to, [from, end], t, left.signal);
      from = there ?? from;
    }
  } finally {
    watch.remove();
  }
}

/** Sends these bytes, and says up to where they're there; null when it was called off by `left`. */
async function putPart(
  uri: string,
  { url, size }: Address,
  [from, end]: [number, number],
  t: Try,
  left: AbortSignal,
): Promise<number | null> {
  const whole = !from && end === size;
  const file = whole ? uri : await partOf(uri, from, end, t);
  const cancel = () => void task.cancelAsync().catch(() => undefined);
  let had = 0;
  const task = FileSystem.createUploadTask(
    url,
    file,
    {
      ...{ httpMethod: 'PUT', uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT },
      // In the background a dropped one starts over by itself, before anybody hears of it. A piece only goes while you're here.
      ...(end < size && { sessionType: FileSystem.FileSystemSessionType.FOREGROUND }),
      ...(!whole && { headers: { 'Content-Range': `bytes ${from}-${end - 1}/${size}` } }),
    },
    ({ totalBytesSent: sent }) => {
      // Dropped, iOS starts over from the first byte by itself: we ask how much is there first.
      if (sent < had) return cancel();
      had = sent;
      t.moved(sent);
    },
  );
  t.part(end - from, from, true);
  t.signal.addEventListener('abort', cancel);
  left.addEventListener('abort', cancel);
  try {
    const sent = await task.uploadAsync().catch((e: unknown) => {
      if (left.aborted) return null;
      throw e;
    });
    if (left.aborted && !sent) return null;
    if (!sent) throw new Error('The connection was lost');
    if (sent.status >= 300 && sent.status !== 308)
      throw new Refused(`upload ${sent.status}`, sent.status);
    t.heard(ANSWER);
    return sent.status < 300 ? size : end;
  } finally {
    t.signal.removeEventListener('abort', cancel);
    if (!whole) void FileSystem.deleteAsync(file, { idempotent: true }).catch(() => {});
  }
}

/** What Google takes to answer, in ms. */
const ANSWER = 300;
const PIECE = 4_000_000;
/** These bytes of a video as a file of their own: iOS sends only whole files while the app is away. */
async function partOf(uri: string, from: number, end: number, t: Try): Promise<string> {
  const rest = new File(Paths.cache, `rest-${Date.now()}`);
  rest.create();
  const [video, out] = [new File(uri).open(FileMode.ReadOnly), rest.open(FileMode.WriteOnly)];
  try {
    video.offset = from;
    for (let left = end - from; left > 0; left -= PIECE) {
      if (t.signal.aborted) throw new Error('Cancelled');
      await out.writeBytes(await video.readBytes(Math.min(PIECE, left)));
      t.part(0, from);
    }
  } finally {
    video.close();
    out.close();
  }
  return rest.uri;
}

/** Saves a new recipe with its chapters. Its video is linked by `attachVideo` once uploaded. */
export async function publishRecipe(input: NewRecipe): Promise<Recipe> {
  const uid = await myId();
  const { id } = must(
    await db()
      .from('recipes')
      .insert({
        creator_id: uid,
        title: input.title.trim(),
        description: input.description.trim(),
        access: input.access,
        serves: input.serves,
        intro: input.intro,
        duration: input.media.duration,
        cover_at: input.coverAt ?? null,
        covers: input.covers ?? null,
      })
      .select('id')
      .single(),
  ) as { id: string };
  const { error } = await db()
    .from('chapters')
    .insert(input.chapters.map((c, position) => ({ recipe_id: id, position, ...c })));
  if (error) {
    // Half a recipe is no recipe: take it back, so trying again doesn't leave two.
    await deleteRecipe(id).catch(() => undefined);
    throw error;
  }
  return getRecipe(id);
}

/** Links a finished upload to your recipe. */
export async function attachVideo(recipeId: string, uploadId: string) {
  await video({ action: 'attach', recipeId, uploadId });
}

/** A signed still from the middle of each step, by chapter position; only steps you may watch. */
export const getStills = (recipeId: string) =>
  video<Record<number, string>>({ action: 'stills', id: recipeId });

/** Small pictures of a recipe's whole video in one image; null unless you may watch all of it. */
export const getStoryboard = (recipeId: string) =>
  video<Storyboard | null>({ action: 'storyboard', id: recipeId });

/** Deletes a finished upload you closed without publishing. Never throws: a sweep gets the rest. */
export async function discardUpload(uploadId: string) {
  await video({ action: 'discard', uploadId }).catch(() => undefined);
}

/**
 * Saves everything about your own posted recipe, all of it or none (the database refuses anyone
 * else's). Emails nobody, and leaves its video and when it was posted alone.
 */
export async function saveRecipe({ id, title, description, ...input }: SavedRecipe) {
  must(
    await db().rpc('save_recipe', {
      ...{ recipe: id, title: title.trim(), description: description.trim() },
      ...{ access: input.access, serves: input.serves, intro: input.intro },
      ...{ chapters: input.chapters, cover_at: input.coverAt ?? null },
    }),
  );
}

/** Deletes your recipe and its video on Mux (the server checks it's yours). */
export async function deleteRecipe(id: string) {
  await video({ action: 'delete', recipeId: id });
}

/** Deletes your own comment (row-level security allows only your own). */
export async function deleteComment(id: string) {
  must(await db().from('comments').delete().eq('id', id));
}

/** Clears your own leftover videos on Mux (see the video function's `sweep`). Never throws. */
export async function sweepUploads() {
  await video({ action: 'sweep' }).catch(() => undefined);
}
