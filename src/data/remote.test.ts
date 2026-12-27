/// <reference types="jest" />

import { useMe } from './me';
import { addComment, getCooks, getFeed, getRecipe, getRecipes, markCooked, search } from './remote';
jest.mock('./backend', () => {
  const calls: { method: string; args: any[] }[] = [];
  const state = {
    query: { data: null, error: null } as any,
    byTable: {} as Record<string, any[]>,
    rpc: { data: null, error: null } as any,
    session: { data: { session: null }, error: null } as any,
    signInOtp: { data: null, error: null } as any,
    verifyOtp: { data: null, error: null } as any,
    signOut: { data: null, error: null } as any,
    invoke: { data: null, error: null } as any,
  };
  const record = (method: string, args: any[]) => calls.push({ method, args });
  const methods = [
    'select',
    'eq',
    'in',
    'ilike',
    'order',
    'limit',
    'match',
    'or',
    'insert',
    'delete',
    'upsert',
    'maybeSingle',
    'single',
  ];
  const makeBuilder = (table: string) => {
    const builder: any = {};
    for (const method of methods)
      builder[method] = (...args: any[]) => (record(method, args), builder);
    builder.then = (resolve: any, reject: any) => {
      const queued = state.byTable[table];
      const next = queued && queued.length ? queued.shift() : state.query;
      return Promise.resolve(next).then(resolve, reject);
    };
    return builder;
  };
  const client: any = {
    from: (...args: any[]) => (record('from', args), makeBuilder(args[0])),
    rpc: (...args: any[]) => (record('rpc', args), Promise.resolve(state.rpc)),
    storage: {
      from: (bucket: string) => ({
        getPublicUrl: (path: string) => (
          record('getPublicUrl', [bucket, path]),
          { data: { publicUrl: 'https://cdn.test/' + path } }
        ),
      }),
    },
    functions: {
      invoke: (...args: any[]) => (record('invoke', args), Promise.resolve(state.invoke)),
    },
    auth: {
      getSession: (...args: any[]) => (record('getSession', args), Promise.resolve(state.session)),
      signInWithOtp: (...args: any[]) => (
        record('signInWithOtp', args),
        Promise.resolve(state.signInOtp)
      ),
      verifyOtp: (...args: any[]) => (record('verifyOtp', args), Promise.resolve(state.verifyOtp)),
      signOut: (...args: any[]) => (record('signOut', args), Promise.resolve(state.signOut)),
    },
  };
  const must = (result: any) => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };
  const myId = async () => {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error('Sign in first');
    return id;
  };
  return {
    live: true,
    db: () => client,
    myId,
    must,
    __fake: {
      calls,
      state,
      reset() {
        calls.length = 0;
        state.query = { data: null, error: null };
        state.byTable = {};
        state.rpc = { data: null, error: null };
        state.session = { data: { session: null }, error: null };
        state.signInOtp = { data: null, error: null };
        state.verifyOtp = { data: null, error: null };
        state.signOut = { data: null, error: null };
        state.invoke = { data: null, error: null };
      },
    },
  };
});

type Res = { data: any; error: any };
type Fake = {
  calls: { method: string; args: any[] }[];
  state: {
    query: Res;
    byTable: Record<string, Res[]>;
    rpc: Res;
    session: Res;
    signInOtp: Res;
    verifyOtp: Res;
    signOut: Res;
    invoke: Res;
  };
  reset: () => void;
};
const { __fake: fake } = jest.requireMock('./backend') as { __fake: Fake };

const profile = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  name: 'Cook',
  bio: 'bio',
  price_cents: 500,
  photo_url: null as string | null,
  subscribers_count: 41,
  ...over,
});

const row = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  title: 'Title',
  description: 'Desc',
  access: 'free',
  pick: false,
  serves: 4,
  intro: true,
  mux_playback_id: 'p0' as string | null,
  duration: 100,
  likes_count: 10,
  cooks_count: 7,
  posted_at: '2026-01-01T00:00:00Z',
  creator: profile(),
  chapters: [] as any[],
  ...over,
});

const rows = (...data: any[]) => ({ data, error: null });

beforeEach(() => {
  fake.reset();
  useMe.setState({
    id: 'u1',
    signedIn: true,
    name: 'You',
    liked: [],
    following: [],
    subscriptions: [],
    payoutsReady: false,
  });
});

describe('getFeed', () => {
  it('splits picks and latest and maps snake_case rows', async () => {
    fake.state.byTable.recipes = [
      rows(row({ id: 'a', pick: true, likes_count: 5, cooks_count: 2 })),
      rows(row({ id: 'b', pick: false })),
    ];
    const feed = await getFeed();
    expect(feed.picks.map((r) => r.id)).toEqual(['a']);
    expect(feed.latest.map((r) => r.id)).toEqual(['b']);
    const [recipe] = feed.picks;
    expect(recipe.creator.price).toBe(5);
    expect(recipe.creator.subscribers).toBe(41);
    expect(recipe.creator.photo).toBeUndefined();
    expect(recipe.likes).toBe(5);
    expect(recipe.cookCount).toBe(2);
    expect(recipe.postedAt).toBe('2026-01-01T00:00:00Z');
  });
});

describe('pages', () => {
  const many = (n: number) =>
    rows(...Array.from({ length: n }, (_, i) => row({ id: `r${i}`, mux_playback_id: null })));

  it('says where the next one starts, counting recipes that aren’t shown', async () => {
    fake.state.byTable.recipes = [many(0), many(20)];
    const first = await getFeed();
    expect(first.recipes).toEqual([]);
    expect(first.next).toBe('2026-01-01T00:00:00Z|r19');
    fake.state.byTable.recipes = [many(3)];
    fake.calls.length = 0;
    expect((await getFeed(first.next)).next).toBeNull();
    expect(fake.calls.find((c) => c.method === 'or')?.args).toEqual([
      'posted_at.lt."2026-01-01T00:00:00Z",and(posted_at.eq."2026-01-01T00:00:00Z",id.lt.r19)',
    ]);
    // Picks came with the first.
    expect(fake.calls.filter((c) => c.method === 'from')).toHaveLength(1);
  });
});

describe('getRecipe', () => {
  it('sorts chapters by position and drops position', async () => {
    fake.state.query = rows(
      row({
        chapters: [
          { position: 2, start: 20, text: 'two', ingredients: [] },
          { position: 1, start: 5, text: 'one', ingredients: [] },
        ],
      }),
    );
    const recipe = await getRecipe('r1');
    expect(recipe.chapters.map((c) => c.start)).toEqual([5, 20]);
    expect('position' in recipe.chapters[0]).toBe(false);
  });

  it('asks the video function for signed links, only for recipes with a Mux video', async () => {
    fake.state.query = rows(row({ mux_playback_id: 'p1' }));
    fake.state.invoke = {
      data: { r1: { stream: 'https://stream.test/p1.m3u8', poster: 'x' } },
      error: null,
    };
    const withVideo = await getRecipe('r1');
    expect(withVideo.media.uri).toBe('https://stream.test/p1.m3u8');
    expect(fake.calls.find((c) => c.method === 'invoke')!.args).toEqual([
      'video',
      { body: { action: 'play', ids: ['r1'] } },
    ]);

    fake.reset();
    // A recipe whose video is still uploading: only its creator gets it.
    fake.state.session = { data: { session: { user: { id: profile().id } } }, error: null };
    fake.state.query = rows(row({ mux_playback_id: null }));
    const noVideo = await getRecipe('r1');
    expect(noVideo.media.uri).toBeUndefined();
    expect(fake.calls.some((c) => c.method === 'invoke')).toBe(false);
  });

  it('subtracts my own like from the count', async () => {
    useMe.setState({ liked: ['r1'] });
    fake.state.query = rows(row({ likes_count: 10 }));
    const recipe = await getRecipe('r1');
    expect(recipe.likes).toBe(9);
  });

  it('throws when no row comes back', async () => {
    fake.state.query = rows();
    await expect(getRecipe('nope')).rejects.toThrow('No recipe with id nope');
  });
});

describe('getRecipes', () => {
  it('keeps the order of ids and skips missing ones', async () => {
    fake.state.query = rows(row({ id: 'a' }), row({ id: 'c' }));
    const recipes = await getRecipes(['c', 'b', 'a']);
    expect(recipes.map((r) => r.id)).toEqual(['c', 'a']);
  });

  it('returns [] for [] without calling from', async () => {
    expect(await getRecipes([])).toEqual([]);
    expect(fake.calls.length).toBe(0);
  });
});

describe('search', () => {
  it('returns empty results without any call for a blank query', async () => {
    expect(await search('')).toEqual({ recipes: [], creators: [], next: null });
    expect(fake.calls.length).toBe(0);
  });

  it('calls rpc and only lists people who have recipes', async () => {
    fake.state.rpc = { data: ['r2', 'r1'], error: null };
    fake.state.byTable = {
      profiles: [
        {
          data: [
            profile({ id: 'c1', name: 'Miso Maria' }),
            profile({ id: 'c2', name: 'Miso Moe' }),
          ],
          error: null,
        },
      ],
      recipes: [
        {
          data: [
            row({ id: 'r1', posted_at: '2026-01-01T00:00:00Z' }),
            row({ id: 'r2', posted_at: '2026-02-01T00:00:00Z' }),
          ],
          error: null,
        },
        { data: [{ creator_id: 'c1' }], error: null },
      ],
    };
    const results = await search(' miso ');
    expect(fake.calls.find((c) => c.method === 'rpc')).toEqual({
      method: 'rpc',
      args: ['search_recipes', { q: 'miso' }],
    });
    expect(results.creators.map((c) => c.id)).toEqual(['c1']);
    expect(results.recipes.map((r) => r.id)).toEqual(['r2', 'r1']);
  });
});

describe('getCooks', () => {
  it('puts photo cooks first, newest first within each group', async () => {
    fake.state.query = {
      data: [
        { user_id: 'a', photo: false, cooked_at: '2026-01-03T00:00:00Z', user: { name: 'A' } },
        { user_id: 'b', photo: true, cooked_at: '2026-01-01T00:00:00Z', user: { name: 'B' } },
        { user_id: 'c', photo: true, cooked_at: '2026-01-02T00:00:00Z', user: { name: 'C' } },
        { user_id: 'd', photo: false, cooked_at: '2026-01-04T00:00:00Z', user: { name: 'D' } },
      ],
      error: null,
    };
    const cooks = await getCooks('r1');
    expect(cooks.map((c) => c.id)).toEqual(['c', 'b', 'd', 'a']);
  });
});

describe('addComment', () => {
  it('inserts the trimmed text with the session user id', async () => {
    fake.state.session = { data: { session: { user: { id: 'u1' } } }, error: null };
    await addComment({ recipeId: 'r1', name: 'N', text: '  hi there  ' });
    const insert = fake.calls.find((c) => c.method === 'insert');
    expect(insert!.args).toEqual([
      { recipe_id: 'r1', user_id: 'u1', text: 'hi there', reply_to: null, at: null },
    ]);
  });

  it('throws Sign in first when there is no session', async () => {
    await expect(addComment({ recipeId: 'r1', name: 'N', text: 'x' })).rejects.toThrow(
      'Sign in first',
    );
  });
});

describe('markCooked', () => {
  it('is a cook of its own every time, with no say about its photo', async () => {
    fake.state.session = { data: { session: { user: { id: 'u1' } } }, error: null };
    fake.state.query = { data: { id: 'k1' }, error: null };
    expect(await markCooked({ recipeId: 'r1', name: 'N' })).toBe('k1');
    const insert = fake.calls.find((c) => c.method === 'insert');
    expect(insert!.args).toEqual([{ recipe_id: 'r1', user_id: 'u1' }]);
  });
});

describe('payoutSession', () => {
  it('asks for a new code only when the server says that’s what is missing', async () => {
    const { payoutSession } = jest.requireActual('./remote');
    const answer = (body: object) => ({
      data: null,
      error: { message: 'no', context: { status: 401, json: async () => body } },
    });
    fake.state.session = { data: { session: { user: { email: 'a@b.c' } } }, error: null };
    fake.state.invoke = answer({ code: true });
    await expect(payoutSession(true)).rejects.toMatchObject({ email: 'a@b.c' });
    fake.state.invoke = answer({});
    await expect(payoutSession(true)).rejects.toMatchObject({ message: 'no' });
  });
});

describe('errors', () => {
  it('throws the message from any { error } response', async () => {
    fake.state.query = { data: null, error: { message: 'boom' } };
    await expect(getFeed()).rejects.toThrow('boom');

    fake.state.rpc = { data: null, error: { message: 'boom' } };
    await expect(search('miso')).rejects.toThrow('boom');
  });
});

describe('recipes still uploading', () => {
  it('are hidden from everyone but their creator', async () => {
    fake.state.query = rows(row({ id: 'r1' }), row({ id: 'r2', mux_playback_id: null }));
    const feed = await getFeed();
    expect(feed.latest.map((r) => r.id)).toEqual(['r1']);
  });
});
