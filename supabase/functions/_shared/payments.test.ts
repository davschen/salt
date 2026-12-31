// The payment functions, whole, with a small Stripe and database (fakes.ts). What Stripe really does is tried
// with its own test clocks.
import * as mockWorld from './fakes.ts';

const { shop, tables, alerts, calls, paid } = mockWorld;
let env: Record<string, string | undefined>;

// The website has nothing to do with payments: src/data/page.test.ts.
jest.mock('./front-check', () => ({ frontCheck: async () => [] }));
jest.mock('npm:stripe@23.4.0', () => ({ __esModule: true, default: mockWorld.FakeStripe }), {
  virtual: true,
});
jest.mock('npm:@supabase/supabase-js@2.121.0', () => ({ createClient: () => mockWorld.db }), {
  virtual: true,
});
jest.mock('npm:@mux/mux-node@15.5.1', () => ({ __esModule: true, default: class {} }), {
  virtual: true,
});
jest.mock(
  'npm:@supabase/server@1.10.0',
  () => ({
    withSupabase: (_: unknown, run: (req: unknown, ctx: unknown) => unknown) => (req: unknown) =>
      run(req, {
        userClaims: { id: mockWorld.user(), email: 'fan@example.com' },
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
/** What the message is signed with. */
let signature = 'whsec';
async function ask(name: string, method = 'POST', body: object = {}) {
  const text = JSON.stringify(body);
  const req = {
    method,
    json: async () => body,
    text: async () => text,
    headers: new Map([['stripe-signature', signature]]),
  };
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
  signature = 'whsec';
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
  tables.customers = [{ id: 'cus_ann', profile_id: 'ann' }];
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
    expect(shop.refunds[0].amount).toBe(700);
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

  it('also when they’re two customers at Stripe', async () => {
    tables.customers.push({ id: 'cus_web', profile_id: 'ann' });
    const app = paid('ann', 'maria');
    const web = paid('ann', 'maria');
    shop.subs[1].customer = 'cus_web';
    await message(web);
    expect(live()).toEqual([app]);
    expect(inTable()).toEqual([app]);
    expect(shop.refunds).toHaveLength(1);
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

describe('changing your mind', () => {
  const cancel = () => ask('subscribe', 'DELETE', { creatorId: 'maria' });

  it('cancelled and still in: subscribing again goes on, and costs nothing now', async () => {
    paid('ann', 'maria');
    await cancel();
    expect(await subscribe()).toEqual({ status: 200, subscribed: true });
    expect(shop.subs[0].cancel_at_period_end).toBe(false);
    expect(tables.subscriptions[0].cancel_at_period_end).toBe(false);
    expect(shop.sessions).toEqual([]);
  });

  it('also when they cancelled on Stripe’s own page, which says it another way', async () => {
    const id = paid('ann', 'maria');
    shop.subs[0].cancel_at = shop.subs[0].items.data[0].current_period_end;
    await message(id);
    expect(tables.subscriptions[0].cancel_at_period_end).toBe(true);
    expect(await subscribe()).toEqual({ status: 200, subscribed: true });
    expect(shop.subs[0].cancel_at).toBeNull();
    expect(tables.subscriptions[0].cancel_at_period_end).toBe(false);
  });

  it('not when the creator is leaving', async () => {
    paid('ann', 'maria');
    await cancel();
    tables.profiles[1].leaving_at = '2099-01-01';
    expect((await subscribe()).status).toBe(400);
    expect(shop.subs[0].cancel_at_period_end).toBe(true);
  });

  it('declined when the free trial ends: locked, another card instead of another payment, and out at once', async () => {
    paid('ann', 'maria', { status: 'past_due', months: 0 });
    shop.subs[0].trial_end = 1;
    shop.invoices.push({ subscription: shop.subs[0].id, amount_paid: 0 });
    expect((await subscribe()).url).toMatch('https://billing/');
    expect(tables.subscriptions[0].status).toBe('unpaid');
    // Who has paid once keeps everything while Stripe tries again.
    shop.invoices[0].amount_paid = 700;
    expect((await subscribe()).subscribed).toBe(true);
    expect(tables.subscriptions[0].status).toBe('past_due');
    shop.invoices[0].amount_paid = 0;
    expect((await ask('subscribe', 'DELETE', { creatorId: 'maria' })).subscribed).toBe(false);
    expect(live()).toEqual([]);
    expect(inTable()).toEqual([]);
  });

  it('a bank that wants a yes: its page, not the one for another card', async () => {
    paid('ann', 'maria', { status: 'past_due' });
    shop.intents.pi_1 = { status: 'requires_action' };
    shop.subs[0].latest_invoice = {
      hosted_invoice_url: 'https://invoice',
      payments: { data: [{ payment: { payment_intent: 'pi_1' } }] },
    };
    const card = () => ask('subscribe', 'POST', { card: true });
    expect((await card()).url).toBe('https://invoice');
    shop.intents.pi_1.status = 'requires_payment_method';
    expect((await card()).url).toMatch('https://billing/');
  });
});

describe('paid on a creator’s web page', () => {
  /** Somebody typed this address at Stripe's checkout on maria's page, and paid. */
  const web = (
    email: string,
    { trial = false, ...more }: { trial?: boolean; created?: number } = {},
  ) => {
    const id = paid('x', 'maria', {
      months: trial ? 0 : 1,
      status: trial ? 'trialing' : 'active',
      ...more,
    });
    const sub = shop.subs.find((s) => s.id === id)!;
    Object.assign(sub, {
      customer: `cus_${id}`,
      metadata: { web: 'yes', creator_id: 'maria' },
      trial_end: trial ? 1 : null,
    });
    shop.emails[`cus_${id}`] = email;
    return id;
  };
  const verdict = (id: string) => tables.web.find((w) => w.id === id)?.verdict;
  const back = () => shop.refunds.reduce((sum, r) => sum + r.amount, 0);
  beforeEach(() => {
    tables.users = [
      { id: 'ann', email: 'ann@x.co' },
      { id: 'maria', email: 'maria@x.co' },
    ];
  });

  it('nobody we know: an account with that address, and in', async () => {
    const id = web(' New@X.co');
    expect((await message(id)).status).toBe(200);
    expect(tables.users.at(-1)).toEqual({ id: 'new', email: 'new@x.co' });
    expect(tables.subscriptions).toEqual([
      expect.objectContaining({ fan_id: 'new', stripe_subscription_id: id }),
    ]);
    // Again, and what comes later about it: nothing changes.
    await message(id);
    expect([live(), back(), tables.users.length]).toEqual([[id], 0, 3]);
  });

  it('two messages at once make one account and one subscription', async () => {
    const id = web('new@x.co');
    let other;
    mockWorld.before.createUser = () => (other = message(id));
    expect((await message(id)).status).toBe(200);
    expect((await other)!.status).toBe(200);
    expect(tables.users).toHaveLength(3);
    expect(live()).toEqual([id]);
    expect(back()).toBe(0);
  });

  it('has an account already: it goes on theirs, though it’s another customer', async () => {
    const id = web('Ann@x.co');
    await message(id);
    expect(tables.users).toHaveLength(2);
    expect(tables.subscriptions[0]).toMatchObject({ fan_id: 'ann', stripe_subscription_id: id });
    // The app knows now too: no second one.
    expect((await subscribe()).subscribed).toBe(true);
  });

  it('subscribes already, from the app: the newer one ends and is paid back whole', async () => {
    const app = paid('ann', 'maria');
    await message(app);
    const id = web('ann@x.co');
    await message(id);
    expect([live(), inTable(), back()]).toEqual([[app], [app], 700]);
    expect(verdict(id)).toBe('already');
  });

  it('also when our table doesn’t know it', async () => {
    const app = paid('ann', 'maria');
    const id = web('ann@x.co');
    await message(id);
    expect([live(), back(), verdict(id)]).toEqual([[app], 700, 'already']);
  });

  it('two tabs: one subscription', async () => {
    const [one, two] = [web('new@x.co'), web('new@x.co')];
    await Promise.all([message(two), message(one)]);
    expect(live()).toHaveLength(1);
    expect(back()).toBe(700);
    expect(inTable()).toEqual(live());
  });

  it('had the free days before: ends at once, nothing charged', async () => {
    tables.past_subscriptions = [{ fan_id: 'ann', creator_id: 'maria' }];
    const id = web('ann@x.co', { trial: true });
    await message(id);
    expect([live(), back(), verdict(id)]).toEqual([[], 0, 'trial']);
    expect(tables.subscriptions ?? []).toEqual([]);
  });

  it.each([
    ['the creator themselves', 'maria@x.co', () => {}, 'self'],
    [
      'barred after a dispute',
      'ann@x.co',
      () => (tables.barred = [{ fan: 'ann', creator: 'maria' }]),
      'gone',
    ],
    [
      'the creator left meanwhile',
      'new@x.co',
      () => (tables.profiles[1].leaving_at = '2099-01-01'),
      'gone',
    ],
    [
      'suspended meanwhile',
      'new@x.co',
      () => (tables.profiles[1].suspended_at = '2026-01-01'),
      'gone',
    ],
  ])('%s: ended and paid back', async (_, email, change, said) => {
    change();
    const id = web(email);
    await message(id);
    expect([live(), back(), verdict(id)]).toEqual([[], 700, said]);
    // Later messages about it don't bring it back, nor pay twice.
    await message(id, { type: 'customer.subscription.deleted' });
    expect([live(), back(), inTable()]).toEqual([[], 700, []]);
  });

  it('a failure in between is tried again, and paid back once', async () => {
    const id = web('maria@x.co');
    mockWorld.before['subscriptions.cancel'] = () => {
      throw new Error('Stripe is down');
    };
    expect((await message(id)).status).toBe(500);
    expect((await message(id)).status).toBe(200);
    expect([live(), back()]).toEqual([[], 700]);
  });

  it('no message ever came: the nightly check finds it', async () => {
    const id = web('new@x.co', { created: 1 });
    tables.check = [{}];
    await ask('money');
    expect(inTable()).toEqual([id]);
  });

  it('deleting the account ends it, whichever customer it’s on', async () => {
    await message(web('ann@x.co'));
    await message(paid('ann', 'zoe'));
    expect((await ask('account', 'DELETE')).deleted).toBe(true);
    expect(live()).toEqual([]);
  });

  describe('the button', () => {
    const TOKEN = 'a'.repeat(64);
    const join = (body: object, type = 'application/json') =>
      start('join')
        .fetch({
          method: 'POST',
          json: async () => body,
          headers: new Map([
            ['content-type', type],
            ['x-forwarded-for', '1.2.3.4'],
          ]),
        })
        .then(async (r) => ({ status: r.status, ...(await r.json()) }));

    it('opens a checkout from a look at your own page, for nobody in particular', async () => {
      tables.recipes[0].id = 'r1';
      expect((await join({ preview: TOKEN, recipe: 'r1' })).url).toBeTruthy();
      const { customer, metadata, success_url } = shop.sessions[0];
      expect(customer).toBeUndefined();
      expect(metadata).toEqual({ web: 'yes', creator_id: 'maria', recipe_id: 'r1' });
      expect(success_url).toBe('https://cookwithsalt.com/_/in/{CHECKOUT_SESSION_ID}');
    });

    it('never for a stranger on the test copy', async () => {
      expect((await join({ link: 'maria' })).status).toBe(403);
      expect((await join({ preview: 'b'.repeat(64) })).status).toBe(404);
      expect(shop.sessions).toEqual([]);
    });

    it('for everybody on the real one, while payments are open', async () => {
      Object.assign(env, { SALT_COPY: 'real', STRIPE_SECRET_KEY: 'sk_live_x' });
      expect((await join({ link: 'maria' })).url).toBeTruthy();
      mockWorld.setState('paused');
      expect((await join({ link: 'maria' })).status).toBe(423);
      expect(shop.sessions).toHaveLength(1);
    });

    it('not with a form from another page, and not without end', async () => {
      expect((await join({ preview: TOKEN }, 'text/plain')).status).toBe(415);
      for (let i = 0; i < 20; i++) await join({ preview: TOKEN });
      expect((await join({ preview: TOKEN })).status).toBe(429);
    });

    it('the free days, but not for who says they had them', async () => {
      tables.profiles[1].trial_days = 7;
      await join({ preview: TOKEN });
      await join({ preview: TOKEN, now: true });
      expect(shop.sessions.map((s) => s.subscription_data.trial_period_days)).toEqual([
        7,
        undefined,
      ]);
    });
  });
});

describe('cancelling online', () => {
  const mails: { to: string[]; text: string }[] = [];
  let work: Promise<unknown>[] = [];
  const manage = async (body: object) => {
    const r = await start('manage').fetch({
      ...{ method: 'POST', json: async () => body },
      headers: new Map([['content-type', 'application/json']]),
    });
    await Promise.all(work);
    return { status: r.status, ...(await r.json()) };
  };
  beforeEach(() => {
    mails.length = 0;
    work = [];
    Object.assign(env, { SALT_COPY: 'real', STRIPE_SECRET_KEY: 'sk_live_x', RESEND_API_KEY: 'x' });
    Object.assign(globalThis, {
      EdgeRuntime: { waitUntil: (p: Promise<unknown>) => work.push(p) },
      fetch: async (_: string, { body }: { body: string }) => (
        mails.push(JSON.parse(body)),
        { ok: true }
      ),
    });
    tables.users = [
      { id: 'ann', email: 'ann@x.co' },
      { id: 'maria', email: 'maria@x.co' },
    ];
  });

  it('says the same to everybody, and writes only to who pays', async () => {
    paid('ann', 'maria');
    const known = await manage({ email: ' Ann@x.co' });
    expect(known).toEqual({ status: 200, ok: true });
    for (const email of ['nobody@x.co', 'maria@x.co'])
      expect(await manage({ email })).toEqual(known);
    expect(mails.map((m) => m.to)).toEqual([['ann@x.co']]);
    expect(mails[0].text).toContain(`https://cookwithsalt.com/_/manage/${'c'.repeat(64)}`);
  });

  it('three an hour for one address, and the answer stays the same', async () => {
    paid('ann', 'maria');
    for (let i = 0; i < 5; i++) expect((await manage({ email: 'ann@x.co' })).ok).toBe(true);
    expect(mails).toHaveLength(3);
  });

  it('opens Stripe’s page for each card they pay with, once', async () => {
    tables.customers.push({ id: 'cus_web', profile_id: 'ann' });
    tables.profiles.push({ id: 'zoe', name: 'Zoe' });
    paid('ann', 'maria');
    paid('ann', 'zoe');
    shop.subs[1].customer = 'cus_web';
    await manage({ email: 'ann@x.co' });
    const { pages } = await manage({ token: 'c'.repeat(64) });
    expect(pages.map((p: { creators: string[] }) => p.creators)).toEqual([['maria'], ['Zoe']]);
    expect(pages[1].url).toMatch('cus_web');
    expect((await manage({ token: 'c'.repeat(64) })).status).toBe(410);
    expect((await manage({ token: 'x' })).status).toBe(410);
  });

  it('writes to nobody from the test copy', async () => {
    Object.assign(env, { SALT_COPY: 'test', STRIPE_SECRET_KEY: 'sk_test_x' });
    paid('ann', 'maria');
    expect((await manage({ email: 'ann@x.co' })).ok).toBe(true);
    expect(mails).toEqual([]);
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

  it('a fan deletes theirs: everything they pay at Stripe ends', async () => {
    paid('ann', 'maria');
    paid('ann', 'somebody our table never heard of');
    await ask('account', 'DELETE');
    expect(live()).toEqual([]);
    expect(calls.at(-1)).toBe('user deleted');
  });
});

describe('money that goes back', () => {
  const { creatorHas, paymentOf } = mockWorld;
  const refunded = (charge: string) => message(charge, { type: 'charge.refunded' });
  const dispute = async (charge: string, type: string, moved: number[]) => {
    shop.disputes = [
      {
        ...{ id: 'dp_1', charge, amount: 700, reason: 'fraudulent', status: 'needs_response' },
        ...{ payment_intent: paymentOf(shop.subs[0].id).pi },
        balance_transactions: moved.map((amount) => ({ amount })),
      },
    ];
    paymentOf(shop.subs[0].id).charge.disputed = true;
    return message('', { type, data: { object: shop.disputes[0] } });
  };
  const askFor = (row: object) =>
    (tables.asked = [{ id: 1, why: 'asked us', cents: null, ...row }]);

  it('a refund: the fan has all of it, the creator gives their $5.75, Salt its fee', async () => {
    const { pi } = paymentOf(paid('ann', 'maria'));
    expect(creatorHas()).toBe(575);
    askFor({ payment: pi });
    await ask('money');
    expect(tables.asked[0]).toMatchObject({
      done: true,
      said: { fan: 700, creator: -575, salt: -125 },
    });
    expect(creatorHas()).toBe(0);
  });

  it('a part of it, asked twice, is given once', async () => {
    const { pi, charge } = paymentOf(paid('ann', 'maria'));
    askFor({ payment: pi, cents: 350 });
    await ask('money');
    // The answer got lost: it's asked again an hour later.
    tables.asked[0].done = false;
    shop.refunds.forEach((r) => (r.idempotencyKey = 'older'));
    await ask('money');
    expect(charge.amount_refunded).toBe(350);
    expect(tables.asked[0].said).toEqual({ fan: 350, creator: -287, salt: -63 });
  });

  it('one made in Stripe’s dashboard takes the creator’s part back too, once', async () => {
    const { charge } = paymentOf(paid('ann', 'maria'));
    Object.assign(charge, { amount_refunded: 700, refunded: true });
    await refunded(charge.id);
    await refunded(charge.id);
    expect(creatorHas()).toBe(0);
    expect(tables.back).toEqual([expect.objectContaining({ cents: 575, settled: true })]);
  });

  it('the creator’s balance is too small: the fan has it at once, the rest is tried again', async () => {
    const { pi, charge } = paymentOf(paid('ann', 'maria'));
    const poor = () => {
      throw Object.assign(new Error('Insufficient funds'), { code: 'balance_insufficient' });
    };
    askFor({ payment: pi });
    mockWorld.before.reverse = poor;
    await ask('money');
    expect(charge.refunded).toBe(true);
    mockWorld.before.reverse = poor;
    await refunded(charge.id);
    expect(tables.back[0]).toMatchObject({ settled: false });
    expect(alerts[`reversal-${charge.id}`]).toBe(1);
    await ask('money');
    expect(creatorHas()).toBe(0);
    expect(tables.back[0]).toMatchObject({ settled: true, cents: 575 });
  });

  it('a dispute: the creator’s part comes back, it ends at once, and there’s no new one', async () => {
    const { charge } = paymentOf(paid('ann', 'maria', { created: Math.floor(Date.now() / 1000) }));
    await dispute(charge.id, 'charge.dispute.created', []);
    expect(live()).toHaveLength(1);
    await dispute(charge.id, 'charge.dispute.funds_withdrawn', [-700]);
    expect(live()).toEqual([]);
    expect(creatorHas()).toBe(0);
    expect(shop.refunds).toEqual([]);
    expect((await subscribe()).status).toBe(400);
    expect(alerts['dispute-dp_1']).toBe(2);
    expect(tables.back[0]).toMatchObject({ cents: 575, disputed: true });
  });

  it('a dispute that’s won: the creator gets it again, once', async () => {
    const { charge } = paymentOf(paid('ann', 'maria'));
    await dispute(charge.id, 'charge.dispute.funds_withdrawn', [-700]);
    await dispute(charge.id, 'charge.dispute.funds_reinstated', [-700, 700]);
    await dispute(charge.id, 'charge.dispute.funds_reinstated', [-700, 700]);
    expect(creatorHas()).toBe(575);
    expect(tables.back[0]).toMatchObject({ cents: 0, settled: true });
  });
});

describe('the check every night', () => {
  const run = async () => {
    tables.check = [{}];
    await ask('money');
    return tables.check[0].said as { subscriptions: number; found: string[]; error?: string };
  };
  const now = Math.floor(Date.now() / 1000);

  it('finds nothing when all is well', async () => {
    await message(paid('ann', 'maria'));
    expect(await run()).toEqual({ subscriptions: 1, found: [] });
    expect(alerts).toEqual({});
  });

  it('lets in who pays and isn’t in, and takes out who doesn’t pay', async () => {
    const sub = paid('ann', 'maria');
    expect((await run()).found).toEqual([`${sub}: pays but isn’t in, put right`]);
    expect(inTable()).toEqual([sub]);
    shop.subs[0].status = 'canceled';
    expect((await run()).found).toEqual([`${sub}: in, but nobody pays; taken out`]);
    expect(inTable()).toEqual([]);
  });

  it('two for one pair: one stays', async () => {
    const [older] = [paid('ann', 'maria'), paid('ann', 'maria')];
    expect((await run()).found).toEqual([`${older}: is one of 2 for the same pair, put right`]);
    expect(live()).toEqual([older]);
    expect(shop.refunds).toHaveLength(1);
  });

  it('a wrong price, end date or cancelling in our table is put right', async () => {
    await message(paid('ann', 'maria'));
    for (const wrong of [
      { price_cents: 500 },
      { cancel_at_period_end: true },
      { current_period_end: '2020-01-01' },
    ]) {
      Object.assign(tables.subscriptions[0], wrong);
      expect((await run()).found).toHaveLength(1);
      expect((await run()).found).toEqual([]);
    }
  });

  it('puts Salt’s fee right, and only reports an account that isn’t the creator’s', async () => {
    const sub = paid('ann', 'maria');
    await message(sub);
    shop.subs[0].application_fee_percent = 7.89;
    expect((await run()).found).toEqual([`${sub}: Salt's fee was 7.89%, now 17.89%`]);
    shop.subs[0].transfer_data.destination = 'acct_other';
    expect((await run()).found).toHaveLength(1);
    expect(shop.subs[0].transfer_data.destination).toBe('acct_other');
    expect(alerts).toEqual({ [`account-${sub}`]: 1 });
  });

  it('declined for more than 21 days: ended by us', async () => {
    const fresh = paid('ann', 'maria', { status: 'past_due', created: now - 20 * 86_400 });
    await message(fresh);
    expect((await run()).found).toEqual([]);
    expect(live()).toEqual([fresh]);
    shop.subs[0].latest_invoice.created = now - 22 * 86_400;
    await run();
    expect(live()).toEqual([]);
    expect(inTable()).toEqual([]);
  });

  it('says so when messages never came, a payout failed, Stripe stopped a creator, or there’s no money', async () => {
    Object.assign(shop, { events: [{ id: 'evt_lost' }], balance: -500 });
    shop.payouts = [{ id: 'po_1', failure_code: 'account_closed' }];
    shop.accounts.acct_maria = 'restricted';
    tables.profiles[1].payouts_ready = true;
    expect((await run()).found).toHaveLength(4);
    expect(Object.keys(alerts).sort()).toEqual([
      ...['balance', 'messages', 'payout-po_1', 'stopped-acct_maria'],
    ]);
    expect(tables.profiles[1].payouts_ready).toBe(false);
  });

  it('emails each alert once on the real copy, and again when the email didn’t go', async () => {
    Object.assign(env, { SALT_COPY: 'real', STRIPE_SECRET_KEY: 'rk_live_x', RESEND_API_KEY: 're' });
    const send = jest.fn().mockResolvedValue({ ok: false });
    Object.assign(globalThis, { fetch: send });
    tables.untold = [{ what: 'balance', words: 'No money. Refunds fail.' }];
    await ask('money');
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
      ...{ to: ['hello@cookwithsalt.com'], subject: 'Payments: No money' },
    });
    send.mockResolvedValue({ ok: true });
    await ask('money');
    await ask('money');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('founding months end for everybody else when one of them fails', async () => {
    Object.assign(tables.profiles[1], { fee_percent: 0, fee_until: '2026-01-01' });
    const good = paid('ann', 'maria');
    tables.subscriptions = [
      { creator_id: 'maria', stripe_subscription_id: 'sub_broken' },
      { creator_id: 'maria', stripe_subscription_id: good },
    ];
    shop.subs[0].application_fee_percent = 7.89;
    await ask('fee-reset');
    expect(shop.subs[0].application_fee_percent).toBe(17.89);
    expect(alerts).toEqual({ 'fee-sub_broken': 1 });
    // Tried again tomorrow.
    expect(tables.profiles[1].fee_percent).toBe(0);
  });
});

describe('leaving', () => {
  const now = Math.floor(Date.now() / 1000);
  const day = 86_400;
  const maria = () => tables.profiles.find((p) => p.id === 'maria');
  beforeEach(() => {
    mockWorld.setUser('maria');
  });

  it('a creator with subscribers: no renewals, nobody new, and all of it goes when the last month ends', async () => {
    const early = paid('ann', 'maria', { created: now - 20 * day });
    tables.profiles.push({ id: 'bo' });
    tables.billing.push({ profile_id: 'bo', stripe_customer_id: 'cus_bo' });
    tables.customers.push({ id: 'cus_bo', profile_id: 'bo' });
    const late = paid('bo', 'maria', { created: now - 5 * day });
    for (const id of [early, late]) await message(id);
    shop.sessions = [
      { id: 'cs', status: 'open', customer: 'cus_x', metadata: { creator_id: 'maria' } },
    ];
    const on = new Date((now + 25 * day) * 1000).toISOString();
    expect(await ask('account', 'GET')).toEqual({ status: 200, subscribers: 2, on });
    expect(await ask('account', 'DELETE')).toEqual({ status: 200, deleted: false, on });
    expect(maria()!.leaving_at).toBe(on);
    expect(shop.subs.every((s) => s.cancel_at_period_end)).toBe(true);
    expect(live()).toHaveLength(2);
    expect(shop.sessions[0].status).toBe('expired');

    tables.check = [{}];
    await ask('money');
    expect(maria()).toBeTruthy();
    maria()!.leaving_at = new Date((now - 60) * 1000).toISOString();
    tables.check = [{}];
    await ask('money');
    expect(maria()).toBeUndefined();
    expect(calls).toContain('user deleted');
  });

  it('takes it back: everybody renews but who cancelled themselves', async () => {
    const [stays] = [paid('ann', 'maria')];
    tables.profiles.push({ id: 'bo' });
    const cancelled = paid('bo', 'maria');
    shop.subs[1].cancel_at_period_end = true;
    for (const id of [stays, cancelled]) await message(id);
    await ask('account', 'DELETE');
    expect(await ask('account', 'POST', { stay: true })).toMatchObject({ on: null });
    expect(shop.subs.map((s) => s.cancel_at_period_end)).toEqual([false, true]);
    expect(maria()!.leaving_at).toBeNull();
  });

  it('nobody pays them: gone at once; and nothing is deleted when Stripe doesn’t answer', async () => {
    tables.billing[1].stripe_customer_id = 'cus_maria';
    tables.customers.push({ id: 'cus_maria', profile_id: 'maria' });
    paid('maria', 'ann');
    mockWorld.before['subscriptions.cancel'] = () => {
      throw new Error('Stripe is down');
    };
    expect((await ask('account', 'DELETE')).status).toBe(502);
    expect(maria()).toBeTruthy();
    expect(await ask('account', 'DELETE')).toMatchObject({ deleted: true });
    expect(maria()).toBeUndefined();
    expect(live()).toEqual([]);
  });

  it('days nobody could watch go back, by the day, once', async () => {
    paid('ann', 'maria', { created: now - 20 * day });
    const at = (n: number) => new Date((now + n * day) * 1000).toISOString();
    tables.days = [
      { id: 1, creator: 'maria', from_at: at(-10), until_at: at(-4), why: 'suspended' },
    ];
    await ask('money');
    await ask('money');
    // 6 of 30 days of $7, of which the creator gives back their part.
    expect(tables.asked).toHaveLength(1);
    expect(tables.asked[0].said).toEqual({ fan: 140, creator: -115, salt: -25 });
  });
});

describe('setting Stripe up', () => {
  it('does it once, keeps what proves a message is Stripe’s, and says what only the owner can do', async () => {
    delete env.STRIPE_WEBHOOK_SECRET;
    await ask('setup');
    expect(shop.endpoints.map((e) => [e.url, e.connect])).toEqual([
      ['https://salt/functions/v1/stripe-webhook', false],
      ['https://salt/functions/v1/stripe-webhook?creators', true],
    ]);
    expect(shop.settings.payouts.minimum_balance_by_currency).toEqual({ usd: 10_000 });
    expect(tables.setup[0].changed).toHaveLength(5);
    expect(tables.setup[0].missing).toContain('Statement: COOKWITHSALT');
    expect(tables.setup[0].missing).toContain('Stripe doesn’t let this account pay out yet');
    const made = structuredClone(shop.endpoints);
    await ask('setup');
    expect(tables.setup[0].changed).toEqual([]);
    expect(shop.endpoints).toEqual(made);

    // Messages signed with either are ours, others aren't.
    const sub = paid('ann', 'maria');
    signature = 'somebody else';
    expect((await message(sub)).status).toBe(400);
    signature = shop.endpoints[0].secret;
    expect((await message(sub)).status).toBe(200);
  });

  it('puts back what somebody changed in the dashboard, and replaces a webhook nobody knows the secret of', async () => {
    delete env.STRIPE_WEBHOOK_SECRET;
    shop.endpoints = [
      {
        id: 'old',
        url: 'https://salt/functions/v1/stripe-webhook',
        enabled_events: [],
        status: 'enabled',
      },
      { id: 'other', url: 'https://elsewhere', enabled_events: [] },
    ];
    await ask('setup');
    expect(shop.endpoints.map((e) => e.id)).not.toContain('old');
    expect(shop.endpoints.map((e) => e.id)).toContain('other');
    Object.assign(shop.endpoints[1], { status: 'disabled' });
    await ask('setup');
    expect(tables.setup[0].changed).toHaveLength(1);
  });
});

describe('what people change themselves', () => {
  it('a new card: it’s for everything, and what was declined is paid at once', async () => {
    expect((await ask('subscribe', 'POST', { card: true })).url).toMatch(
      'https://billing/cus_ann/bpc_',
    );
    paid('ann', 'maria', { status: 'past_due' });
    Object.assign(shop.subs[0], { latest_invoice: 'in_1', default_payment_method: 'pm_old' });
    const customer = { id: 'cus_ann', invoice_settings: { default_payment_method: 'pm_new' } };
    const changed = (previous_attributes: object) =>
      message('', { type: 'customer.updated', data: { object: customer, previous_attributes } });
    await changed({ name: 'Ann' });
    expect(calls).toEqual([]);
    await changed({ invoice_settings: { default_payment_method: 'pm_old' } });
    expect(calls).toEqual(['pay in_1']);
    expect(shop.subs[0].default_payment_method).toBe('');
  });

  it('a creator’s other bank account: they hear of it, but not of the first one', async () => {
    env.RESEND_API_KEY = 're';
    const send = jest.fn().mockResolvedValue({ ok: true });
    Object.assign(globalThis, { fetch: send });
    const bank = () =>
      message('', { type: 'account.external_account.created', account: 'acct_maria' });
    const theirs = tables.billing.find((b) => b.profile_id === 'maria')!;
    theirs.profile = { payouts_ready: false };
    await bank();
    expect(send).not.toHaveBeenCalled();
    theirs.profile = { payouts_ready: true };
    await bank();
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
      ...{ to: ['maria@example.com'], subject: 'Your payouts now go to another bank account.' },
    });
  });

  it('ten checkouts a day', async () => {
    for (let i = 0; i < 10; i++) expect((await subscribe()).status).toBe(200);
    expect((await subscribe()).status).toBe(429);
    expect(shop.sessions[0]).toMatchObject({
      ...{ allowed_payment_method_types: ['card', 'link'], adaptive_pricing: { enabled: false } },
    });
  });
});
