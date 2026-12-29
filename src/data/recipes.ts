import { Gone } from './limit';
import {
  ME,
  SAMPLE_COMMENTS,
  SAMPLE_COOKS,
  SAMPLE_CREATORS,
  SAMPLE_RECIPES,
  SAMPLE_SUBSCRIBERS,
} from './sample';
import type { Sending } from './remote';
import type { Trip } from './trip';
import type { RecipeLine } from '../../supabase/functions/_shared/read-recipe';
import type { Seen } from '../../supabase/functions/_shared/look';
import type { Placed, Placing } from '../../supabase/functions/_shared/place';
import type { Half, Halves } from '../../supabase/functions/_shared/rework';
import type { SplitLine, Video } from '../../supabase/functions/_shared/split-stream';
import type { Written } from '../../supabase/functions/_shared/split-video';
import { subscribersCsv } from '../../supabase/functions/_shared/subscribers';
import { bridgeEnd, paidEmails } from '../../supabase/functions/_shared/substack';
import { canWatch, useMe } from './me';
import type {
  Cue,
  NewReport,
  PayoutSession,
  News,
  Made,
  Page,
  Reported,
  Settle,
  TakenDown,
  Comment,
  Cook,
  Creator,
  Feed,
  Growth,
  ToFollow,
  ImportResult,
  Recipe,
  SearchResults,
  Subscriber,
  Timing,
} from './types';

/**
 * The data functions screens read through hooks.ts. Today they answer from sample data after a
 * short delay; when Supabase arrives, only their insides change.
 */
const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));
const newestFirst = (list: Recipe[]) =>
  [...list].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
const missing = (what: string, id: string) => new Gone(`No ${what} with id ${id}`);

/** What salt took down or closed in the sample, by kind and id. */
const down = new Map<string, string>();
const hidden = (person: string) =>
  useMe.getState().blocked.some((b) => b.id === person) || down.has(`person-${person}`);
/** The sample's recipes as you'd see them. */
const visible = () =>
  SAMPLE_RECIPES.flatMap((r) => {
    const takenDown = down.get(`recipe-${r.id}`);
    if (r.creator.id === ME.id) return takenDown === undefined ? r : { ...r, takenDown };
    return takenDown !== undefined || hidden(r.creator.id) ? [] : r;
  });

/** How many recipes come at a time. */
const PAGE = 20;
const page = (list: Recipe[], after: string | null): Page => {
  const from = Number(after ?? 0);
  const next = from + PAGE;
  return { recipes: list.slice(from, next), next: next < list.length ? String(next) : null };
};

/** Home feed: Salt picks first (with the first page), then everything else newest first. */
export async function getFeed(after: string | null = null): Promise<Feed & Page> {
  await delay();
  const all = newestFirst(visible());
  const latest = page(
    all.filter((r) => !r.pick),
    after,
  );
  return { ...latest, picks: after ? [] : all.filter((r) => r.pick), latest: latest.recipes };
}

export async function getRecipe(id: string): Promise<Recipe> {
  await delay();
  const recipe = visible().find((r) => r.id === id);
  if (!recipe) throw missing('recipe', id);
  return recipe;
}

/** Recipes by id, in the order given (the calendar). Ids that no longer exist are skipped. */
export async function getRecipes(ids: string[]): Promise<Recipe[]> {
  await delay();
  return ids.flatMap((id) => visible().filter((r) => r.id === id));
}

export async function getCreator(id: string): Promise<Creator> {
  await delay();
  const creator = id === ME.id ? ME : SAMPLE_CREATORS.find((c) => c.id === id);
  if (!creator || hidden(id)) throw missing('creator', id);
  // A copy, like a server answer: changes to the sample (setSettings) then show as new data.
  const hasPaid = visible().some((r) => r.creator.id === id && r.access === 'paid');
  return { ...creator, hasPaid };
}

/** `total`: how many they've posted, on every page. */
export async function getCreatorRecipes(
  creatorId: string,
  after: string | null = null,
): Promise<Page & { total: number }> {
  await delay();
  const all = newestFirst(visible().filter((r) => r.creator.id === creatorId));
  return { ...page(all, after), total: all.length };
}

/** Case-insensitive match on recipe titles, descriptions and ingredients, and creator names. */
export async function search(
  query: string,
  after: string | null = null,
): Promise<SearchResults & Page> {
  await delay(150);
  const q = query.trim().toLowerCase();
  if (!q) return { recipes: [], creators: [], next: null };
  const has = (s: string) => s.toLowerCase().includes(q);
  const found = visible().filter(
    (r) =>
      has(r.title) ||
      has(r.description) ||
      r.chapters.some((c) => c.ingredients.some((i) => has(i.name))),
  );
  return {
    ...page(newestFirst(found), after),
    creators: after ? [] : SAMPLE_CREATORS.filter((c) => has(c.name) && !hidden(c.id)),
  };
}

/** Sample mode reads the file the same way and pretends none of the fans use salt yet. */
export async function importSubstack(csv: string): Promise<ImportResult> {
  await delay();
  const paid = paidEmails(csv);
  if (!paid.length)
    throw new Error('No paying subscribers found. Upload the paid list from Substack.');
  return {
    paid: paid.length,
    matched: 0,
    added: paid.length,
    removed: 0,
    expiresAt: bridgeEnd(new Date()).toISOString(),
  };
}

/** Sample mode sends nothing; it says how many would get the email. */
export async function notifySubscribers(_recipeId: string): Promise<{ sent: number }> {
  await delay();
  return { sent: SAMPLE_SUBSCRIBERS.length };
}

/** Your own subscribers, newest first (Your subscribers). */
export async function getSubscribers(): Promise<Subscriber[]> {
  await delay();
  return SAMPLE_SUBSCRIBERS;
}

/** Creators with something to watch: salt's picks first, then who posted last. Not you. */
export async function getCreatorsToFollow(): Promise<ToFollow[]> {
  await delay();
  const theirs = newestFirst(visible()).filter((r) => r.creator.id !== ME.id);
  return [...new Set(theirs.map((r) => r.creator.id))].map((id) => {
    const some = theirs.filter((r) => r.creator.id === id);
    return { creator: some[0].creator, recipes: some.length };
  });
}

/** Where your subscribers came from since then, and how many cancelled. */
export async function getGrowth(_since: string): Promise<Growth> {
  await delay();
  const mine = SAMPLE_RECIPES.filter((r) => r.creator.id === ME.id).slice(0, 5);
  const recipes = mine.map(({ id, title, media }, i) => ({
    ...{ id, title, poster: media.poster, joined: 9 - 2 * i },
  }));
  return {
    ...{ joined: recipes.reduce((sum, r) => sum + r.joined, 3), cancelled: 2, recipes },
    paying: [{ cents: ME.price * 100, people: ME.subscribers }],
    back: [{ at: new Date().toISOString(), cents: 402, disputed: false }],
  };
}

/** Your subscribers as a CSV file's text. */
export async function getSubscribersCsv(): Promise<string> {
  await delay();
  return subscribersCsv(SAMPLE_SUBSCRIBERS.map((s) => ({ ...s, plan: 'month' as const })));
}

/** Everyone who cooked a recipe: people who posted a photo first, newest first within each. */
export async function getCooks(recipeId: string): Promise<Cook[]> {
  await delay();
  // In the sample a name is a person, with the id `getMade` gives them.
  const cooks = (SAMPLE_COOKS[recipeId] ?? []).map((c) => ({ ...c, id: `p-${c.name}` }));
  return eachOnce(cooks);
}

export function sortCooks(cooks: Cook[]): Cook[] {
  return [...cooks].sort(
    (a, b) => Number(b.photo) - Number(a.photo) || b.cookedAt.localeCompare(a.cookedAt),
  );
}

/** Each person once, by the last time they cooked it, with a photo if they ever posted one. */
export function eachOnce(cooks: Cook[]): Cook[] {
  const people = new Map<string, Cook>();
  for (const c of sortCooks(cooks)) if (!people.has(c.id)) people.set(c.id, c);
  return [...people.values()];
}

/** Finishing cook mode records a cook, every time. Answers with its id, for `sendPhoto`. */
export async function markCooked(input: { recipeId: string; name: string }): Promise<string> {
  await delay();
  const list = (SAMPLE_COOKS[input.recipeId] ??= []);
  const id = `k-${Date.now()}-${list.length}`;
  list.push({ id, name: input.name, cookedAt: new Date().toISOString(), photo: false });
  const recipe = SAMPLE_RECIPES.find((r) => r.id === input.recipeId);
  if (recipe) recipe.cookCount = new Set(list.map((c) => c.name)).size;
  return id;
}

const photos = new Map<string, string>();
const cookOf = (id: string) =>
  Object.values(SAMPLE_COOKS)
    .flat()
    .find((c) => c.id === id);
/** Puts up the photo of something you cooked (`markCooked`'s id). */
export async function sendPhoto(id: string, uri: string) {
  await delay();
  const cook = cookOf(id);
  if (!cook) throw new Error('Not your photo');
  cook.photo = true;
  photos.set(id, uri);
}

/** Takes a photo away: yours, or one on your own recipe. */
export async function removePhoto(id: string) {
  await delay();
  const cook = cookOf(id);
  if (cook) cook.photo = false;
}

export type MadePage = { made: Made[]; next: string | null };
/** What people made with a recipe: your own first, then everyone else's, each newest first. */
export async function getMade(recipeId: string, _from: string | null = null): Promise<MadePage> {
  await delay();
  const made = (SAMPLE_COOKS[recipeId] ?? [])
    .filter((c) => c.photo && !down.has(`photo-${c.id}`))
    .map((c) => ({
      ...{
        id: c.id,
        at: c.cookedAt,
        uri: photos.get(c.id),
        mine: c.name === useMe.getState().name,
      },
      who: { id: `p-${c.name}`, name: c.name },
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || b.at.localeCompare(a.at));
  return { made, next: null };
}

export async function getComments(recipeId: string): Promise<Comment[]> {
  await delay();
  const recipe = SAMPLE_RECIPES.find((r) => r.id === recipeId);
  const seen = (SAMPLE_COMMENTS[recipeId] ?? []).filter(
    (c) => c.userId === ME.id || (!down.has(`comment-${c.id}`) && !hidden(c.userId ?? '')),
  );
  return seen.map((c) => {
    const locked =
      c.replyTo && c.userId === recipe?.creator.id && !canWatch(recipe!, useMe.getState());
    const first = recipe?.intro && recipe.chapters.length > 1 ? 0 : 1;
    const at = c.moment ?? -1;
    const step = (recipe?.chapters.findLastIndex((o) => o.start <= at) ?? -1) + first;
    return {
      ...{ ...c, ...(c.moment !== undefined && step > 0 && { step }) },
      ...(locked && { text: '', locked: true as const }),
    };
  });
}

/** Some news, newest first; `next` as in `Page`. */
export type NewsPage = { news: News[]; next: string | null };

export type NewComment = {
  recipeId: string;
  name: string;
  text: string;
  replyTo?: string;
  /** The second of the video it's about (`momentIn`). */ moment?: number;
};

export async function addComment(input: NewComment) {
  await delay();
  const list = (SAMPLE_COMMENTS[input.recipeId] ??= []);
  const to = list.find((c) => c.id === input.replyTo);
  list.push({
    ...(to && { replyTo: to.replyTo ?? to.id }),
    moment: to ? to.moment : input.moment,
    id: `m-${Date.now()}`,
    userId: ME.id,
    name: input.name,
    text: input.text.trim(),
    at: new Date().toISOString(),
  });
}

/** One image holding small pictures of a whole video, evenly spread, and where each is in it. */
export type Storyboard = {
  url: string;
  tile_width: number;
  tile_height: number;
  tiles: { start: number; x: number; y: number }[];
};

export type NewRecipe = Pick<
  Recipe,
  'title' | 'description' | 'access' | 'serves' | 'intro' | 'chapters' | 'media'
> & {
  /** The moment of the video it's shown by, if one was picked. */
  coverAt?: number;
  /** Salt's picks for it. Empty: none, and `coverAt` is your own. */
  covers?: number[];
};

/** Sample only: the last picture, as good as any. */
export const pickCover = async (pictures: string[]) => pictures.map((_, i) => i).reverse();
/** Sample only: Salt's picks for a posted recipe, spread over its video. */
export async function getCovers(id: string): Promise<number[]> {
  const recipe = SAMPLE_RECIPES.find((r) => r.id === id);
  return recipe?.covers ?? [0.8, 0.6, 0.4, 0.2].map((part) => part * (recipe?.media.duration ?? 0));
}

/** Sample only: pretends to upload over a few seconds, reporting progress from 0 to 1. */
export function uploadVideo(
  _uri: string,
  { onProgress, onLine, signal }: Sending = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    let fraction = 0;
    const tick = setInterval(() => {
      if (signal?.aborted) {
        clearInterval(tick);
        reject(new Error('Upload cancelled'));
        return;
      }
      fraction = Math.min(1, fraction + 0.05);
      onProgress?.(fraction);
      onLine?.({ is: 'fine', sent: fraction * 1e8, total: 1e8 });
      if (fraction >= 1) {
        clearInterval(tick);
        resolve(`sample-upload-${Date.now()}`);
      }
    }, 200);
  });
}

/** Sample only: adds the recipe as the signed-in creator. */
export async function publishRecipe(input: NewRecipe): Promise<Recipe> {
  await delay();
  const recipe: Recipe = {
    ...input,
    id: `r-${Date.now()}`,
    title: input.title.trim(),
    description: input.description.trim(),
    creator: ME,
    pick: false,
    postedAt: new Date().toISOString(),
    likes: 0,
    onCalendars: 0,
    cookCount: 0,
  };
  SAMPLE_RECIPES.unshift(recipe);
  SAMPLE_COOKS[recipe.id] = [];
  return recipe;
}

/** A posted recipe as its creator changed it. */
export type SavedRecipe = Omit<NewRecipe, 'media' | 'covers'> & { id: string };

/** Sample only: saves everything about one of your own recipes. */
export async function saveRecipe({ id, ...input }: SavedRecipe) {
  await delay();
  const recipe = SAMPLE_RECIPES.find((r) => r.id === id);
  if (recipe?.creator.id !== ME.id) throw new Error('Not your recipe');
  Object.assign(recipe, input, {
    title: input.title.trim(),
    description: input.description.trim(),
  });
}

/** Sample only: removes a recipe with its cooks and comments. */
export async function deleteRecipe(id: string) {
  await delay();
  const at = SAMPLE_RECIPES.findIndex((r) => r.id === id);
  if (at >= 0) SAMPLE_RECIPES.splice(at, 1);
  delete SAMPLE_COOKS[id];
  delete SAMPLE_COMMENTS[id];
}

/** Sample only: removes a comment. */
export async function deleteComment(id: string) {
  await delay();
  for (const list of Object.values(SAMPLE_COMMENTS)) {
    const at = list.findIndex((c) => c.id === id);
    if (at >= 0) list.splice(at, 1);
  }
}

/** Sample only: two reports to start with, and what you send. */
const reports: (NewReport & { by: string; at: string; settled?: string })[] = [];
const started = () => {
  if (reports.length) return;
  const [recipe] = SAMPLE_RECIPES.filter((r) => r.creator.id !== ME.id);
  const comment = Object.values(SAMPLE_COMMENTS)
    .flat()
    .find((c) => c.userId !== ME.id);
  const at = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  const about = { kind: 'recipe' as const, id: recipe.id };
  reports.push(
    {
      ...{ ...about, by: 'Ana Ruiz', at: at(0.2) },
      ...{ reason: 'It’s someone else’s video', note: 'I’ve seen this on another channel.' },
    },
    { ...about, by: 'Priya S.', at: at(1), reason: 'It’s spam, or not a recipe', note: '' },
  );
  if (comment)
    reports.push({
      ...{ kind: 'comment', id: comment.id, by: 'Theo cooks', at: at(2) },
      ...{ reason: 'Hate or harassment', note: '' },
    });
};

export async function sendReport(report: NewReport) {
  started();
  await delay();
  reports.unshift({ ...report, by: ME.name, at: new Date().toISOString() });
}

/** These reports, gathered by what they're about. */
function gathered(some: typeof reports): Reported[] {
  const things = [...new Map(some.map((r) => [`${r.kind}-${r.id}`, r])).values()];
  return things
    .flatMap(({ kind, id }): Reported[] => {
      const mine = some
        .filter((r) => r.kind === kind && r.id === id)
        .sort((a, b) => b.at.localeCompare(a.at));
      const recipeId =
        kind === 'recipe'
          ? id
          : kind === 'photo'
            ? Object.keys(SAMPLE_COOKS).find((k) => SAMPLE_COOKS[k].some((c) => c.id === id))
            : Object.keys(SAMPLE_COMMENTS).find((k) => SAMPLE_COMMENTS[k].some((c) => c.id === id));
      const recipe = SAMPLE_RECIPES.find((r) => r.id === recipeId);
      const comment = SAMPLE_COMMENTS[recipeId ?? '']?.find((c) => c.id === id);
      const person = SAMPLE_CREATORS.find((c) => c.id === id);
      const by =
        person ??
        (kind === 'photo' ? { id: '', name: cookOf(id)?.name ?? '' } : undefined) ??
        (comment ? { id: comment.userId ?? '', name: comment.name } : recipe?.creator);
      if (!by) return [];
      return [
        {
          ...{
            kind,
            id,
            recipeId,
            poster: kind === 'photo' ? photos.get(id) : recipe?.media.poster,
            at: mine[0].at,
          },
          title: person?.name ?? comment?.text ?? recipe?.title ?? '',
          by: { id: by.id, name: by.name },
          reports: mine.map(({ reason, by: who, note, at }) => ({ reason, by: who, note, at })),
        },
      ];
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

export async function getReports(): Promise<Reported[]> {
  started();
  await delay();
  return gathered(reports.filter((r) => !r.settled));
}

export async function getTakenDown(): Promise<TakenDown[]> {
  await delay();
  return gathered(reports.filter((r) => r.settled && down.has(`${r.kind}-${r.id}`)))
    .map((r) => ({ ...r, settledAt: reports.find((o) => o.id === r.id && o.settled)!.settled! }))
    .sort((a, b) => b.settledAt.localeCompare(a.settledAt));
}

export async function settleReport({ kind, id, action }: Settle) {
  await delay();
  const mine = reports.filter((r) => r.kind === kind && r.id === id);
  const now = new Date().toISOString();
  if (action !== 'restore') mine.forEach((r) => (r.settled = action === 'undo' ? undefined : now));
  if (action === 'takeDown') down.set(`${kind}-${id}`, mine[0]?.reason ?? '');
  if (action === 'undo' || action === 'restore') down.delete(`${kind}-${id}`);
}

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
let seenNews = ago(12);
/** Sample only: one of each kind. */
function sampleNews(): News[] {
  const recipe = newestFirst(SAMPLE_RECIPES).find((r) => r.creator.id !== ME.id)!;
  const { id, name, photo } = recipe.creator;
  const [on, comments] = Object.entries(SAMPLE_COMMENTS).find(([, list]) => list.length)!;
  const about = SAMPLE_RECIPES.find((r) => r.id === on)!;
  const reply = comments[0];
  const items: Omit<News, 'isNew'>[] = [
    {
      ...{ id: 'n1', kind: 'recipe', at: ago(0.3), person: { id, name, photo }, others: 0 },
      recipe: { id: recipe.id, title: recipe.title, poster: recipe.media.poster },
    },
    {
      ...{ id: 'n2', kind: 'reply', at: ago(1), others: 0, commentId: reply.id, text: reply.text },
      person: { id: reply.userId ?? '', name: reply.name },
      recipe: { id: about.id, title: about.title, poster: about.media.poster },
    },
    { id: 'n3', kind: 'subscriber', at: ago(3), person: { id: 'f1', name: 'Ana Ruiz' }, others: 2 },
    { id: 'n4', kind: 'payout', at: ago(30), others: 0, amount: 182.4 },
  ];
  const { newsOff, quiet } = useMe.getState();
  return items
    .filter((n) => !newsOff.includes(n.kind) && !(n.person && quiet.includes(n.person.id)))
    .filter((n) => !n.person || !hidden(n.person.id))
    .map((n) => ({ ...n, isNew: n.at > seenNews }));
}

export async function getNews(_after: string | null = null): Promise<NewsPage> {
  await delay();
  return { news: sampleNews(), next: null };
}
export async function hasNews(): Promise<boolean> {
  await delay();
  return sampleNews().some((n) => n.isNew);
}
export async function markNewsSeen() {
  await delay();
  seenNews = new Date().toISOString();
}
/** Sample only: nothing is sent. */
export async function savePushToken(_token: string) {}

/** Sample only: nothing to link (sample recipes have no real video). */
export async function attachVideo(_recipeId: string, _uploadId: string) {
  await delay();
}

/** Where else a step's times can come from: your recipe, what's said and what's seen. */
export type TimingNotes = {
  recipe: string;
  /** Where each step starts, to tell which of it is about which. */
  starts: number[];
  cues: Cue[];
  seen: Seen[];
};

/**
 * Sample only: a stand-in for the server's reading, enough for "every 45 minutes, 4 times" and
 * "for 10 minutes".
 */
export async function readTiming(
  _title: string,
  texts: string[],
  _notes: TimingNotes,
): Promise<(Timing | null)[] | null> {
  await delay();
  return texts.map((text, i) => {
    const found = text.match(/(every|for) (\d+) (min|hour)/i);
    if (!found) return null;
    const wait = Number(found[2]) * (found[3].toLowerCase() === 'min' ? 60 : 3600);
    const times = Number(text.match(/(\d+) times/i)?.[1] ?? 1);
    const verb = text.trim().split(/\W/)[0];
    return {
      label: `${verb[0].toUpperCase()}${verb.slice(1).toLowerCase()}`,
      verb: /fold/i.test(text) ? 'Fold' : verb,
      handsOn: 300,
      rounds: Array.from({ length: times }, (_, n) => ({
        wait: found[1].toLowerCase() === 'every' && n === times - 1 ? 0 : wait,
      })),
      needs: i > 0 ? [i - 1] : [],
    };
  });
}

/**
 * Sample only: a stand-in for the server's reading. Lines that start with a number are
 * ingredients, the others steps.
 */
export async function readRecipe(
  text: string,
  onLine: (line: RecipeLine) => void,
  signal: AbortSignal,
): Promise<void> {
  const lines = text.split('\n').flatMap((l) => l.trim() || []);
  const ingredients = lines.flatMap((l) => {
    const [, qty, unit, name] = l.match(/^([\d.]+) ?(g|ml|cups?|tbsp|tsp)? (.+)$/) ?? [];
    return qty ? [{ qty: Number(qty), unit: unit ?? '', name }] : [];
  });
  const [title, ...steps] = lines.filter((l) => !/^\d/.test(l));
  const say = async (line: RecipeLine) => {
    await new Promise((next) => setTimeout(next, 350));
    if (signal.aborted) throw new Error('Stopped');
    onLine(line);
  };
  if (!ingredients.length && !steps.length) return say({ type: 'not-recipe' });
  await say({ type: 'recipe', title: title ?? '', description: '', serves: null });
  for (const step of steps) {
    const used = ingredients.filter((i) => step.toLowerCase().includes(i.name));
    used.forEach((i) => ingredients.splice(ingredients.indexOf(i), 1));
    await say({ type: 'step', text: step, ingredients: used });
  }
  if (ingredients.length) await say({ type: 'leftover', ingredients });
  await say({ type: 'done' });
}

const SAMPLE_SPLIT: Written[] = [
  {
    text: 'Chop half an onion finely and mix it with the mince and tomatoes.',
    ingredients: [
      { qty: 0.5, unit: '', name: 'onion', guess: true },
      { qty: 200, unit: 'g', name: 'minced beef' },
      { qty: 0.5, unit: 'can', name: 'tomatoes' },
    ],
  },
  {
    text: 'Add the garlic, sugar and Worcestershire sauce, and mix.',
    ingredients: [
      { qty: 1, unit: 'clove', name: 'garlic', guess: true },
      { qty: 1, unit: 'tsp', name: 'sugar', guess: true },
      { qty: 1, unit: 'tbsp', name: 'Worcestershire sauce' },
    ],
  },
  {
    text: 'Top with curry roux and butter, cover, and microwave for 12 minutes.',
    ingredients: [
      { qty: 2, unit: '', name: 'pieces curry roux' },
      { qty: 10, unit: 'g', name: 'butter', guess: true },
    ],
  },
  {
    text: 'Mix well, spoon over rice and finish with an egg yolk.',
    ingredients: [
      { qty: null, unit: '', name: 'cooked rice' },
      { qty: 1, unit: '', name: 'egg yolk' },
    ],
  },
];

/**
 * Sample only: a stand-in for the server's split: what you wrote, or a curry, evenly spread and a
 * line at a time.
 */
export async function splitVideo(
  { length, title, recipe }: Video,
  onLine: (line: SplitLine) => void,
  signal: AbortSignal,
  _trip?: Trip,
): Promise<void> {
  const say = async (line: SplitLine) => {
    await new Promise((next) => setTimeout(next, 450));
    if (signal.aborted) throw new Error('Stopped');
    onLine(line);
  };
  // What you wrote, but for its title and its list.
  const wrote = (recipe?.text ?? '').split('\n').flatMap((l) => l.trim() || []);
  const own = wrote.filter((l) => !/^\d/.test(l)).slice(1);
  const bare = own.map((text) => ({ text, ingredients: [] }));
  const { ingredients = [] } = recipe ?? {};
  const placed = await placeIngredients({
    ...{ recipe: recipe?.text ?? '', ingredients, steps: bare, seen: [], cues: [] },
  });
  const steps = own.length
    ? bare.map((s, i) => ({ ...s, ingredients: placed.steps[i] ?? [] }))
    : SAMPLE_SPLIT;
  const part = length / (steps.length + 1);
  if (!title)
    await say({
      ...{ type: 'recipe', title: 'No-water keema curry' },
      description: 'A rich microwave curry with no water added.',
    });
  await say({ type: 'serves', serves: 2 });
  for (const [index, step] of steps.entries())
    await say({
      ...{ type: 'step', index, text: step.text },
      ...{ start: part * (index + 1), sure: index !== 1 },
      ingredients: step.ingredients,
    });
  await say({ type: 'done', leftover: own.length ? placed.leftover : [], cuts: [] });
}

/** Sample only: joined with "then". */
export async function mergeWords([one, two]: [string, string]): Promise<string> {
  await new Promise((next) => setTimeout(next, 900));
  return `${one.replace(/\.$/, '')}, then ${two.charAt(0).toLowerCase()}${two.slice(1)}`;
}

/** Sample only: the words' two halves, and the last ingredient in the second. */
export async function splitWords({ text, ingredients }: Halves): Promise<[Half, Half] | null> {
  await new Promise((next) => setTimeout(next, 900));
  const [one, ...rest] = text.replace(/\.$/, '').split(/,? and /);
  const all = ingredients.map((_, n) => n);
  return [
    { text: `${one}.`, kept: all.slice(0, -1), added: [] },
    { text: `${rest.join(' and ') || 'Mix well'}.`, kept: all.slice(-1), added: [] },
  ];
}

/** Sample only: each on the first step that names it, or where it was seen. */
export async function placeIngredients({ ingredients, steps }: Placing): Promise<Placed> {
  await delay();
  const words = (s: string): string[] => s.toLowerCase().match(/\p{L}{3,}/gu) ?? [];
  const placed: Placed = {
    steps: steps.map((s) => (s.yours ? null : [])),
    leftover: [],
    open: false,
  };
  for (const i of ingredients) {
    const names = (text: string) => words(i.name).some((w) => words(text).includes(w));
    const seen = steps.findIndex((s) => s.ingredients.some((had) => names(had.name)));
    const at = seen >= 0 ? seen : steps.findIndex((s) => !s.yours && names(s.text));
    if (at < 0) placed.leftover.push(i);
    else placed.steps[at]?.push(i);
  }
  return placed;
}

/** Sample only: nothing is seen. */
export async function lookAt(
  _frames: { time: number; jpeg: string }[],
  _trip?: Trip,
): Promise<Seen[]> {
  return [];
}

/** Sample only: nothing is said. */
export async function hearSound(_sound: Uint8Array<ArrayBuffer>, _trip?: Trip): Promise<Cue[]> {
  return [];
}

/** Sample only: no video, so no stills (the stand-in picture shows). */
export async function getStills(_recipeId: string): Promise<Record<number, string>> {
  return {};
}

/** Sample only: no video, so no pictures of it. */
export async function getStoryboard(_recipeId: string): Promise<Storyboard | null> {
  return null;
}

/** Sample only: nothing to delete. */
export async function discardUpload(_uploadId: string) {}

/** Sample only: nothing to clear. */
export async function sweepUploads() {}

/** Sample videos can always play. */
export const videoReady = async (_id: string) => true;

/** Sample data has no Stripe. */
export const payoutSession = async (_manage = false): Promise<PayoutSession | null> => null;
