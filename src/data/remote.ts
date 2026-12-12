import { db, must, myId } from './backend';
import { useMe } from './me';
import type { NewRecipe } from './recipes';
import { sortCooks } from './recipes';
import type { Chapter, Comment, Cook, Creator, Feed, Recipe, SearchResults } from './types';

/**
 * The same functions as recipes.ts, answered by Supabase. Paid steps simply don't come back
 * unless the database's access rules allow them (intro chapter is always free).
 */
type ProfileRow = {
  id: string;
  name: string;
  bio: string;
  price_cents: number;
  photo_url: string | null;
  subscribers_count: number;
};
type RecipeRow = {
  id: string;
  title: string;
  description: string;
  access: Recipe['access'];
  pick: boolean;
  serves: number;
  intro: boolean;
  video_path: string | null;
  duration: number;
  hue: number;
  likes_count: number;
  saves_count: number;
  cooks_count: number;
  posted_at: string;
  creator: ProfileRow;
  chapters: (Chapter & { position: number })[];
};

const PROFILE = 'id,name,bio,price_cents,photo_url,subscribers_count';
const RECIPE = `id,title,description,access,pick,serves,intro,video_path,duration,hue,likes_count,saves_count,cooks_count,posted_at,creator:profiles!creator_id(${PROFILE}),chapters(position,start,text,ingredients)`;

const toCreator = (p: ProfileRow): Creator => ({
  id: p.id,
  name: p.name,
  bio: p.bio,
  photo: p.photo_url ?? undefined,
  price: p.price_cents / 100,
  subscribers: p.subscribers_count,
});

const videoUrl = (path: string) => db().storage.from('videos').getPublicUrl(path).data.publicUrl;

/** Counts exclude your own like and save: screens add those from your live state. */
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
    saves: r.saves_count - Number(me.saved.includes(r.id)),
    cookCount: r.cooks_count,
    serves: r.serves,
    intro: r.intro,
    chapters: [...r.chapters]
      .sort((a, b) => a.position - b.position)
      .map(({ start, text, ingredients }) => ({ start, text, ingredients })),
    media: {
      uri: r.video_path ? videoUrl(r.video_path) : undefined,
      duration: r.duration,
      hue: r.hue,
    },
  };
}

const recipes = () => db().from('recipes').select(RECIPE).order('posted_at', { ascending: false });

async function list(query: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  return must((await query) as { data: RecipeRow[] | null; error: { message: string } | null }).map(
    toRecipe,
  );
}

export async function getFeed(): Promise<Feed> {
  const all = await list(recipes().limit(60));
  return { picks: all.filter((r) => r.pick), latest: all.filter((r) => !r.pick) };
}

export async function getRecipe(id: string): Promise<Recipe> {
  const [recipe] = await list(recipes().eq('id', id));
  if (!recipe) throw new Error(`No recipe with id ${id}`);
  return recipe;
}

export async function getRecipes(ids: string[]): Promise<Recipe[]> {
  if (!ids.length) return [];
  const found = await list(recipes().in('id', ids));
  return ids.flatMap((id) => found.filter((r) => r.id === id));
}

export async function getCreator(id: string): Promise<Creator> {
  const row = must(await db().from('profiles').select(PROFILE).eq('id', id).maybeSingle());
  if (!row) throw new Error(`No creator with id ${id}`);
  return toCreator(row as ProfileRow);
}

export async function getCreatorRecipes(creatorId: string): Promise<Recipe[]> {
  return list(recipes().eq('creator_id', creatorId));
}

export async function search(query: string): Promise<SearchResults> {
  const q = query.trim();
  if (!q) return { recipes: [], creators: [] };
  const ids = must(await db().rpc('search_recipes', { q })) as string[];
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
    recipes: (await getRecipes(ids)).sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
    creators: people.filter((p) => posting.some((r) => r.creator_id === p.id)).map(toCreator),
  };
}

export async function getCooks(recipeId: string): Promise<Cook[]> {
  const rows = must(
    await db()
      .from('cooks')
      .select('user_id,photo,cooked_at,user:profiles(name)')
      .eq('recipe_id', recipeId),
  ) as unknown as { user_id: string; photo: boolean; cooked_at: string; user: { name: string } }[];
  return sortCooks(
    rows.map((c) => ({ id: c.user_id, name: c.user.name, cookedAt: c.cooked_at, photo: c.photo })),
  );
}

export async function markCooked(input: { recipeId: string; name: string; photo: boolean }) {
  must(
    await db()
      .from('cooks')
      .upsert(
        { recipe_id: input.recipeId, user_id: await myId(), photo: input.photo },
        { onConflict: 'recipe_id,user_id', ignoreDuplicates: true },
      ),
  );
}

export async function getComments(recipeId: string): Promise<Comment[]> {
  const rows = must(
    await db()
      .from('comments')
      .select('id,text,created_at,user:profiles(name)')
      .eq('recipe_id', recipeId)
      .order('created_at'),
  ) as unknown as { id: string; text: string; created_at: string; user: { name: string } }[];
  return rows.map((c) => ({ id: c.id, name: c.user.name, text: c.text, at: c.created_at }));
}

export async function addComment(input: { recipeId: string; name: string; text: string }) {
  must(
    await db()
      .from('comments')
      .insert({ recipe_id: input.recipeId, user_id: await myId(), text: input.text.trim() }),
  );
}

/** Uploads the video (until Mux), then the recipe and its chapters. */
export async function publishRecipe(input: NewRecipe): Promise<Recipe> {
  const uid = await myId();
  let video_path: string | null = null;
  if (input.media.uri) {
    const file = await fetch(input.media.uri);
    // Local files report no content type; the extension says what it is.
    const ext = input.media.uri.split('?')[0].split('.').pop()?.toLowerCase();
    const [type, suffix] = ext === 'mov' ? ['video/quicktime', 'mov'] : ['video/mp4', 'mp4'];
    video_path = `${uid}/${Date.now()}.${suffix}`;
    must(
      await db()
        .storage.from('videos')
        .upload(video_path, await file.arrayBuffer(), { contentType: type }),
    );
  }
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
        video_path,
        duration: input.media.duration,
        hue: input.media.hue,
      })
      .select('id')
      .single(),
  ) as { id: string };
  must(
    await db()
      .from('chapters')
      .insert(input.chapters.map((c, position) => ({ recipe_id: id, position, ...c }))),
  );
  return getRecipe(id);
}
