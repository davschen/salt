/// <reference types="jest" />

import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { loadMe, useMe } from './me';

jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(async () => ({ type: 'success' })),
}));
jest.mock('expo-linking', () => ({ createURL: jest.fn(() => 'exp://test/--/back') }));
jest.mock('./backend', () => {
  const calls: { method: string; args: any[] }[] = [];
  const state = {
    query: { data: null, error: null } as any,
    byTable: {} as Record<string, any[]>,
    rpc: { data: null, error: null } as any,
    rpcs: {} as Record<string, any>,
    session: { data: { session: null }, error: null } as any,
    signInOtp: { data: null, error: null } as any,
    verifyOtp: { data: null, error: null } as any,
    signOut: { data: null, error: null } as any,
    invoke: { data: null, error: null } as any,
    invokeQueue: [] as any[],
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
    'insert',
    'update',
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
    rpc: (...args: any[]) => (
      record('rpc', args),
      Promise.resolve(state.rpcs[args[0]] ?? state.rpc)
    ),
    storage: {
      from: (bucket: string) => ({
        getPublicUrl: (path: string) => (
          record('getPublicUrl', [bucket, path]),
          { data: { publicUrl: 'https://cdn.test/' + path } }
        ),
      }),
    },
    functions: {
      invoke: (...args: any[]) => {
        record('invoke', args);
        const next = state.invokeQueue.length ? state.invokeQueue.shift() : state.invoke;
        return Promise.resolve(next);
      },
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
        state.rpcs = {};
        state.session = { data: { session: null }, error: null };
        state.signInOtp = { data: null, error: null };
        state.verifyOtp = { data: null, error: null };
        state.signOut = { data: null, error: null };
        state.invoke = { data: null, error: null };
        state.invokeQueue = [];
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
    rpcs: Record<string, Res>;
    session: Res;
    signInOtp: Res;
    verifyOtp: Res;
    signOut: Res;
    invoke: Res;
    invokeQueue: Res[];
  };
  reset: () => void;
};
const { __fake: fake } = jest.requireMock('./backend') as { __fake: Fake };
const openBrowser = WebBrowser.openAuthSessionAsync as jest.Mock;
const createBackUrl = Linking.createURL as jest.Mock;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const called = (method: string) => fake.calls.find((c) => c.method === method);

beforeEach(() => {
  fake.reset();
  jest.clearAllMocks();
  useMe.setState({
    id: 'u1',
    signedIn: true,
    name: 'You',
    liked: [],
    following: [],
    subscriptions: [],
    ending: {},
    payoutsReady: false,
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('toggle', () => {
  it('inserts a like then deletes it with match when toggled off', async () => {
    useMe.getState().toggle('liked', 'r1');
    expect(useMe.getState().liked).toEqual(['r1']);
    await flush();
    expect(called('insert')!.args).toEqual([{ recipe_id: 'r1', user_id: 'u1' }]);

    useMe.getState().toggle('liked', 'r1');
    expect(useMe.getState().liked).toEqual([]);
    await flush();
    expect(called('delete')!.args).toEqual([]);
    expect(called('match')!.args).toEqual([{ recipe_id: 'r1', user_id: 'u1' }]);
  });

  it('restores the list when the write fails', async () => {
    useMe.setState({ liked: ['a'] });
    fake.state.query = { data: null, error: { message: 'boom' } };
    useMe.getState().toggle('liked', 'r1');
    expect(useMe.getState().liked).toEqual(['r1', 'a']);
    await flush();
    expect(useMe.getState().liked).toEqual(['a']);
  });

  it('writes follows with creator_id and follower_id', async () => {
    useMe.getState().toggle('following', 'c1');
    await flush();
    expect(called('from')!.args).toEqual(['follows']);
    expect(called('insert')!.args).toEqual([{ creator_id: 'c1', follower_id: 'u1' }]);
  });
});

// subscribe / unsubscribe with Stripe Checkout: see the payments test task (.oc).

describe('subscribe', () => {
  it('opens Stripe then resolves once the subscription appears', async () => {
    jest.useFakeTimers();
    fake.state.invoke = { data: { url: 'https://stripe.test/checkout' }, error: null };
    fake.state.byTable = {
      subscriptions: [
        { data: [], error: null },
        { data: [{ creator_id: 'c1' }], error: null },
      ],
    };

    openBrowser.mockResolvedValueOnce({ type: 'success', url: 'exp://test/--/back?paid=1' });

    const pending = useMe.getState().subscribe('c1', 'r1');
    await jest.advanceTimersByTimeAsync(100);
    expect(useMe.getState().paying).toHaveProperty('c1');
    await jest.advanceTimersByTimeAsync(1500);
    expect(await pending).toBe(true);
    expect(useMe.getState().paying).toEqual({});

    expect(openBrowser).toHaveBeenCalledWith('https://stripe.test/checkout', 'exp://test/--/back');
    expect(createBackUrl).toHaveBeenCalledWith('back');
    expect(called('invoke')!.args).toEqual([
      'subscribe',
      {
        method: 'POST',
        body: { creatorId: 'c1', plan: 'month', returnUrl: 'exp://test/--/back', recipeId: 'r1' },
      },
    ]);
    expect(useMe.getState().subscriptions).toContain('c1');
  });

  it('subscribes without a checkout url (sample server) and finds the creator', async () => {
    fake.state.invoke = { data: {}, error: null };
    fake.state.byTable = {
      subscriptions: [{ data: [{ creator_id: 'c1' }], error: null }],
    };

    await useMe.getState().subscribe('c1');

    expect(openBrowser).not.toHaveBeenCalled();
    expect(called('invoke')!.args).toEqual([
      'subscribe',
      {
        method: 'POST',
        body: { creatorId: 'c1', plan: 'month', returnUrl: 'exp://test/--/back' },
      },
    ]);
    expect(useMe.getState().subscriptions).toContain('c1');
  });

  it('says when subscribing is closed, in words for the screen', async () => {
    fake.state.invoke = { data: null, error: { context: { status: 423 } } };
    await expect(useMe.getState().subscribe('c1')).rejects.toThrow(
      'Subscribing is closed for a moment. Try again later.',
    );
  });

  it('is a quiet no when Stripe’s page was closed, after a short look', async () => {
    jest.useFakeTimers();
    fake.state.invoke = { data: { url: 'https://stripe.test/checkout' }, error: null };
    openBrowser.mockResolvedValueOnce({ type: 'cancel' });
    const pending = useMe.getState().subscribe('c1');
    await jest.advanceTimersByTimeAsync(3000);
    expect(await pending).toBe(false);
    expect(useMe.getState().paying).toEqual({});
  });

  it('waits when a payment is on its way already, and gives up after five minutes', async () => {
    jest.useFakeTimers();
    fake.state.invoke = { data: null, error: { context: { status: 409 } } };
    const pending = useMe.getState().subscribe('c1');
    await jest.advanceTimersByTimeAsync(60_000);
    expect(openBrowser).not.toHaveBeenCalled();
    expect(useMe.getState().paying).toHaveProperty('c1');
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(await pending).toBe(false);
  });

  it('rejects when the checkout call fails and does not open the browser', async () => {
    fake.state.invoke = { data: null, error: { message: 'nope' } };

    await expect(useMe.getState().subscribe('c1')).rejects.toEqual({ message: 'nope' });
    expect(openBrowser).not.toHaveBeenCalled();
  });
});

describe('unsubscribe', () => {
  it('sends DELETE and reloads the viewer', async () => {
    useMe.setState({ subscriptions: ['c1'] });
    fake.state.byTable = { subscriptions: [{ data: [], error: null }] };

    await useMe.getState().unsubscribe('c1');

    expect(called('invoke')!.args).toEqual([
      'subscribe',
      { method: 'DELETE', body: { creatorId: 'c1' } },
    ]);
    expect(useMe.getState().subscriptions).toEqual([]);
  });

  it('rejects when the delete call fails', async () => {
    fake.state.invoke = { data: null, error: { message: 'nope' } };

    await expect(useMe.getState().unsubscribe('c1')).rejects.toEqual({ message: 'nope' });
  });
});

describe('setUpPayouts', () => {
  it('resolves true at once when Stripe says ready, without opening the browser', async () => {
    fake.state.invoke = { data: { ready: true }, error: null };

    await expect(useMe.getState().setUpPayouts()).resolves.toBe(true);

    expect(openBrowser).not.toHaveBeenCalled();
    expect(fake.calls.filter((c) => c.method === 'invoke')).toHaveLength(1);
    expect(called('invoke')!.args).toEqual([
      'payouts',
      { method: 'POST', body: { returnUrl: 'exp://test/--/back' } },
    ]);
    expect(useMe.getState().payoutsReady).toBe(true);
  });

  it('opens Stripe then checks again until payouts are ready', async () => {
    fake.state.invokeQueue = [
      { data: { ready: false, url: 'https://stripe.test/onboard' }, error: null },
      { data: { ready: true }, error: null },
    ];

    await expect(useMe.getState().setUpPayouts()).resolves.toBe(true);

    expect(openBrowser).toHaveBeenCalledWith('https://stripe.test/onboard', 'exp://test/--/back');
    const invokes = fake.calls.filter((c) => c.method === 'invoke');
    expect(invokes).toHaveLength(2);
    expect(invokes[1].args).toEqual(['payouts', { method: 'GET', body: undefined }]);
    expect(useMe.getState().payoutsReady).toBe(true);
  });

  it('resolves false when the follow-up check says payouts are still not ready', async () => {
    fake.state.invokeQueue = [
      { data: { ready: false }, error: null },
      { data: { ready: false }, error: null },
    ];

    await expect(useMe.getState().setUpPayouts()).resolves.toBe(false);

    expect(openBrowser).not.toHaveBeenCalled();
    expect(useMe.getState().payoutsReady).toBe(false);
  });
});

describe('sendCode', () => {
  it('sends the trimmed email', async () => {
    await useMe.getState().sendCode('  a@b.com ');
    expect(called('signInWithOtp')!.args).toEqual([
      { email: 'a@b.com', options: { shouldCreateUser: true } },
    ]);
  });

  it('rejects on error', async () => {
    fake.state.signInOtp = { data: null, error: { message: 'nope' } };
    await expect(useMe.getState().sendCode('a@b.com')).rejects.toEqual({
      message: 'nope',
    });
  });
});

describe('verifyCode', () => {
  it('verifies the email otp', async () => {
    await useMe.getState().verifyCode(' a@b.com ', ' 123456 ');
    expect(called('verifyOtp')!.args).toEqual([
      { email: 'a@b.com', token: '123456', type: 'email' },
    ]);
  });

  it('rejects on error', async () => {
    fake.state.verifyOtp = { data: null, error: { message: 'nope' } };
    await expect(useMe.getState().verifyCode('a@b.com', '1')).rejects.toEqual({
      message: 'nope',
    });
  });

  it('lets Apple’s reviewer in with the code the server knows', async () => {
    fake.state.verifyOtp = { data: null, error: { message: 'nope' } };
    fake.state.invoke = { data: { token: 'hash' }, error: null };
    // The fake refuses the second one too: what matters is that it's asked with the server's token.
    await expect(useMe.getState().verifyCode('r@b.com', '123456')).rejects.toBeDefined();
    expect(called('invoke')!.args).toEqual([
      'review',
      { body: { email: 'r@b.com', code: '123456' } },
    ]);
    expect(fake.calls.filter((c) => c.method === 'verifyOtp').at(-1)!.args).toEqual([
      { token_hash: 'hash', type: 'email' },
    ]);
  });
});

describe('your link', () => {
  it('is read after a recipe, and changed', async () => {
    fake.state.byTable = { profiles: [{ data: { link: 'ann' }, error: null }] };
    expect(await useMe.getState().readLink()).toBe('ann');
    fake.state.rpc = { data: { error: 'taken' }, error: null };
    expect(await useMe.getState().changeLink('maria')).toBe('taken');
    expect(useMe.getState().link).toBe('ann');
    fake.state.rpc = { data: { link: 'annie' }, error: null };
    expect(await useMe.getState().changeLink(' Annie ')).toBeNull();
    expect(useMe.getState().link).toBe('annie');
  });
});

describe('loadMe', () => {
  it('clears the viewer lists when there is no user', async () => {
    useMe.setState({
      liked: ['x'],
      following: ['x'],
      subscriptions: ['x'],
      name: 'Old',
      signedIn: true,
    });
    await loadMe(null);
    const state = useMe.getState();
    expect(state.id).toBe('');
    expect(state.name).toBe('');
    expect(state.signedIn).toBe(false);
    expect(state.liked).toEqual([]);
    expect(state.following).toEqual([]);
    expect(state.subscriptions).toEqual([]);
  });

  // loadMe(null) runs after Supabase has already ended the session, so it must not sign out again.
  it('does not call sign-out itself', async () => {
    await loadMe(null);
    expect(fake.calls.some((c) => c.method === 'signOut')).toBe(false);
  });

  it('fills the viewer and lists from the responses', async () => {
    fake.state.byTable = {
      profiles: [{ data: { name: 'Ann' }, error: null }],
      likes: [{ data: [{ recipe_id: 'r1' }, { recipe_id: 'r2' }], error: null }],
      calendar_entries: [
        {
          data: [{ id: 'e1', recipe_id: 'r3', day: null, meal: 'dinner', created_at: 'x' }],
          error: null,
        },
      ],
      follows: [{ data: [{ creator_id: 'c1' }], error: null }],
      subscriptions: [{ data: [{ creator_id: 'c2' }], error: null }],
    };
    await loadMe('u1');
    expect(useMe.getState().calendarRead).toBe(true);
    const state = useMe.getState();
    expect(state.id).toBe('u1');
    expect(state.signedIn).toBe(true);
    expect(state.name).toBe('Ann');
    expect(state.liked).toEqual(['r1', 'r2']);
    expect(state.calendar).toEqual([
      { id: 'e1', recipeId: 'r3', day: null, meal: 'dinner', createdAt: 'x' },
    ]);
    expect(state.following).toEqual(['c1']);
    expect(state.subscriptions).toEqual(['c2']);
  });

  it('knows who hasn’t given a name yet, until they give one', async () => {
    fake.state.byTable = {
      profiles: [{ data: { name: 'New cook', named: false }, error: null }],
    };
    await loadMe('u1');
    expect(useMe.getState().named).toBe(false);
    // Only the bio: still no name.
    await useMe.getState().updateProfile('New cook', 'I bake.');
    expect(useMe.getState().named).toBe(false);
    await useMe.getState().updateProfile('Ann', '');
    expect(useMe.getState()).toMatchObject({ named: true, name: 'Ann' });
  });

  // loadMe maps cancelled rows to `ending` and payouts_ready to payoutsReady.
  it('fills ending only for cancelled rows and payoutsReady from your terms', async () => {
    fake.state.rpcs = { my_terms: { data: { payouts_ready: true, ai_yes: true }, error: null } };
    fake.state.byTable = {
      profiles: [{ data: { name: 'Ann' }, error: null }],
      subscriptions: [
        {
          data: [
            {
              creator_id: 'c1',
              cancel_at_period_end: false,
              current_period_end: '2027-01-01T00:00:00Z',
            },
            {
              creator_id: 'c2',
              cancel_at_period_end: true,
              current_period_end: '2027-02-01T00:00:00Z',
            },
          ],
          error: null,
        },
      ],
    };

    await loadMe('u1');

    expect(useMe.getState().ending).toEqual({ c2: '2027-02-01T00:00:00Z' });
    expect(useMe.getState().payoutsReady).toBe(true);
    expect(useMe.getState().aiYes).toBe(true);
  });

  it('keeps a yes to the AI only once it is saved', async () => {
    useMe.setState({ aiYes: false });
    fake.state.rpcs = { say_ai_yes: { data: null, error: { message: 'offline' } } };
    await expect(useMe.getState().sayAIYes()).rejects.toBeDefined();
    expect(useMe.getState().aiYes).toBe(false);
    fake.state.rpcs = {};
    await useMe.getState().sayAIYes();
    expect(useMe.getState().aiYes).toBe(true);
  });
});

describe('signOut', () => {
  it('clears the lists and calls auth.signOut', async () => {
    useMe.setState({ liked: ['x'], following: ['x'], subscriptions: ['x'] });
    await useMe.getState().signOut();
    const state = useMe.getState();
    expect(state.liked).toEqual([]);
    expect(state.following).toEqual([]);
    expect(state.subscriptions).toEqual([]);
    expect(called('signOut')).toBeDefined();
  });
});
