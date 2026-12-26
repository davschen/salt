// The payment functions, whole, with a small Stripe and database (fakes.ts). What Stripe really does is tried
// with its own test clocks.
import * as mockWorld from './fakes.ts';

const { shop, tables, alerts, calls, paid } = mockWorld;
let env: Record<string, string | undefined>;

jest.mock('npm:stripe@23', () => ({ __esModule: true, default: mockWorld.FakeStripe }), {
  virtual: true,
});
jest.mock('npm:@supabase/supabase-js@2', () => ({ createClient: () => mockWorld.db }), {
  virtual: true,
});
jest.mock('npm:@mux/mux-node@15', () => ({ __esModule: true, default: class {} }), {
  virtual: true,
});
jest.mock(
  'npm:@supabase/server',
  () => ({
    withSupabase: (_: unknown, run: (req: unknown, ctx: unknown) => unknown) => (req: unknown) =>
      run(req, {
        userClaims: { id: 'ann', email: 'fan@example.com' },
        ...{ supabaseAdmin: mockWorld.db, supabase: mockWorld.db },
      }),
  }),
  { virtual: true },
);

type Fn = { fetch: (req: unknown) => Promise<Response> };
/** The function as a server that just started with these settings. */
function start(name: string): Fn {
  let fn!: Fn;
  jest.isolateModules(() => {
    fn = require(`../${name}/index.ts`).default;
  });
  return fn;
}
async function ask(name: string, method = 'POST', body: object = {}) {
  const text = JSON.stringify(body);
  const req = { method, json: async () => body, text: async () => text, headers: new Map() };
  const res = await start(name).fetch(req);
  return { status: res.status, ...(await res.json()) };
}
const subscribe = (more: object = {}) =>
  ask('subscribe', 'POST', {
    creatorId: 'maria',
    plan: 'month',
    returnUrl: 'salt://back',
    ...more,
  });
const message = (id: string, more: object = {}) =>
  ask('stripe-webhook', 'POST', {
    ...{ id: `evt_${Math.random()}`, livemode: false, type: 'customer.subscription.updated' },
    ...{ data: { object: { id } }, ...more },
  });
const live = () => shop.subs.filter((s) => s.status !== 'canceled').map((s) => s.id);
const inTable = () => (tables.subscriptions ?? []).map((s) => s.stripe_subscription_id);

beforeEach(() => {
  mockWorld.reset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  env = {
    ...{ SALT_COPY: 'test', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec' },
    ...{ SUPABASE_URL: 'https://salt' },
  };
  Object.assign(globalThis, {
    Deno: { env: { get: (k: string) => env[k] } },
    Response: {
      json: (b: unknown, i?: { status: number }) => ({
        status: i?.status ?? 200,
        json: async () => b,
      }),
    },
  });
  tables.profiles = ['ann', 'maria'].map((id) => ({ id, name: id, price_cents: 700, demo: false }));
  tables.recipes = [{ id: 'r', creator_id: 'maria', access: 'paid' }];
  tables.billing = [
    { profile_id: 'ann', stripe_customer_id: 'cus_ann' },
    { profile_id: 'maria', stripe_account_id: 'acct_maria' },
  ];
  shop.accounts.acct_maria = 'active';
});

describe('one subscription for one fan and one creator', () => {
  it('closes the checkout left open before it opens another', async () => {
    const first = await subscribe();
    const second = await subscribe();
    expect(second.url).not.toBe(first.url);
    expect(shop.sessions.map((s) => s.status)).toEqual(['expired', 'open']);
  });

  it('says so when they pay already, also when our table doesn’t know', async () => {
    const sub = paid('ann', 'maria');
    expect(await subscribe()).toEqual({ status: 200, subscribed: true });
    expect(shop.sessions).toEqual([]);
    expect(inTable()).toEqual([sub]);
  });

  it('lets nobody pay twice while the first payment goes through', async () => {
    await subscribe();
    mockWorld.before['sessions.expire'] = () => {
      shop.sessions[0].status = 'complete';
      paid('ann', 'maria');
    };
    expect(await subscribe()).toEqual({ status: 200, subscribed: true });
    expect(shop.sessions).toHaveLength(1);
  });

  it('paid twice: the older stays, the newer ends and comes back whole, with the creator’s part', async () => {
    const older = paid('ann', 'maria');
    const newer = paid('ann', 'maria');
    await message(newer);
    expect(live()).toEqual([older]);
    expect(inTable()).toEqual([older]);
    expect(shop.refunds).toEqual([
      expect.objectContaining({ reverse_transfer: true, refund_application_fee: true }),
    ]);
    expect(shop.refunds[0]).not.toHaveProperty('amount');
    // Told once, and a second message changes nothing.
    await message(newer);
    expect(shop.refunds).toHaveLength(1);
    expect(alerts).toEqual({ [`twice-${newer}`]: 1 });
  });

  it('gives the money back even when ending it fails the first time', async () => {
    paid('ann', 'maria');
    const newer = paid('ann', 'maria');
    mockWorld.before['subscriptions.cancel'] = () => {
      throw new Error('Stripe is down');
    };
    expect((await message(newer)).status).toBe(500);
    expect((await message(newer)).status).toBe(200);
    expect(live()).toHaveLength(1);
    expect(shop.refunds).toHaveLength(1);
  });

  it('keeps the one that works when the older card is declined, and gives nothing old back', async () => {
    const declined = paid('ann', 'maria', { status: 'past_due', months: 5 });
    const works = paid('ann', 'maria');
    await message(declined);
    expect(live()).toEqual([works]);
    expect(shop.refunds).toEqual([]);
  });

  it('when one ends, the other keeps them in', async () => {
    const [first, second] = [paid('ann', 'maria'), paid('ann', 'maria')];
    shop.subs.find((s) => s.id === first)!.status = 'canceled';
    await message(first, { type: 'customer.subscription.deleted' });
    expect(inTable()).toEqual([second]);
  });

  it('never writes the older of two answers last', async () => {
    const sub = paid('ann', 'maria');
    // The first message has read Stripe; before it writes, the subscription ends and that's written.
    mockWorld.before['subscriptions.list'] = async () => {
      shop.subs[0].status = 'canceled';
      await message(sub, { type: 'customer.subscription.deleted' });
    };
    await message(sub);
    expect(inTable()).toEqual([]);
  });

  it('a sample gives way to the real one', async () => {
    tables.subscriptions = [{ fan_id: 'ann', creator_id: 'maria', sample: true }];
    expect((await subscribe()).url).toBeTruthy();
    const sub = paid('ann', 'maria');
    await message(sub);
    expect(tables.subscriptions).toEqual([expect.objectContaining({ sample: false })]);
  });

  it('cancels what Stripe has, also when our table doesn’t know of it', async () => {
    paid('ann', 'maria');
    expect(await ask('subscribe', 'DELETE', { creatorId: 'maria' })).toMatchObject({
      endsAtPeriodEnd: true,
    });
    expect(shop.subs[0].cancel_at_period_end).toBe(true);
    expect(tables.subscriptions[0].cancel_at_period_end).toBe(true);
  });

  it('paid after they blocked each other, or after one left: ended and paid back', async () => {
    const now = Math.floor(Date.now() / 1000);
    tables.blocks = [{ blocker_id: 'maria', blocked_id: 'ann' }];
    await message(paid('ann', 'maria', { created: now }));
    tables.profiles.pop();
    await message(paid('ann', 'maria', { created: now }));
    expect(live()).toEqual([]);
    expect(shop.refunds).toHaveLength(2);
    expect(inTable()).toEqual([]);
  });
});

describe('nobody gets in for free', () => {
  it.each([
    ['no key', { STRIPE_SECRET_KEY: undefined }],
    ['nobody said which copy', { SALT_COPY: undefined }],
    ['a live key on the test copy', { STRIPE_SECRET_KEY: 'sk_live_x' }],
    ['a sandbox key on the real copy', { SALT_COPY: 'real' }],
    [
      'a limited sandbox key on the real copy',
      { SALT_COPY: 'real', STRIPE_SECRET_KEY: 'rk_test_x' },
    ],
  ])('%s: closed, nothing given, and the owner hears it', async (_, wrong) => {
    Object.assign(env, wrong);
    expect(await subscribe()).toMatchObject({ status: 423, closed: true });
    expect(tables.subscriptions ?? []).toEqual([]);
    expect(alerts['stripe-key']).toBe(1);
    // Deleting an account would leave their card charged.
    expect((await ask('account', 'DELETE')).status).toBe(503);
    expect(calls).toEqual([]);
  });

  it.each(['paused', 'closed'])('%s: nobody new, and who pays stays', async (state) => {
    mockWorld.setState(state);
    expect(await subscribe()).toMatchObject({ status: 423, closed: true });
    await message(paid('ann', 'maria'));
    expect(inTable()).toHaveLength(1);
    expect(await subscribe()).toMatchObject({ subscribed: true });
  });

  it('refuses a message of the other kind', async () => {
    const sub = paid('ann', 'maria');
    expect((await message(sub, { livemode: true })).status).toBe(400);
    expect(inTable()).toEqual([]);
  });

  it('takes no money for a creator Stripe can’t pay at that moment', async () => {
    shop.accounts.acct_maria = 'pending';
    expect((await subscribe()).status).toBe(400);
    expect(tables.profiles[1].payouts_ready).toBe(false);
    expect(shop.sessions).toEqual([]);
  });

  it('demo creators take test payments, never real ones', async () => {
    tables.profiles[1].demo = true;
    tables.billing.pop();
    expect((await subscribe()).url).toBeTruthy();
    expect(shop.sessions[0].subscription_data).not.toHaveProperty('transfer_data');
    Object.assign(env, { SALT_COPY: 'real', STRIPE_SECRET_KEY: 'rk_live_x' });
    expect((await subscribe()).status).toBe(400);
  });

  it('a year is refused, not turned into a month', async () => {
    expect((await subscribe({ plan: 'year' })).status).toBe(400);
    expect(shop.sessions).toEqual([]);
  });

  it('deleting an account ends everything they pay at Stripe', async () => {
    paid('ann', 'maria');
    paid('ann', 'somebody our table never heard of');
    await ask('account', 'DELETE');
    expect(live()).toEqual([]);
    expect(calls.at(-1)).toBe('user deleted');
  });
});
