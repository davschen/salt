// A Stripe and a database small enough to read, for the payment tests: the functions run whole, as deployed.
/* eslint-disable */
type Row = Record<string, any>;
export const tables: Record<string, Row[]> = {};
export const alerts: Record<string, number> = {};
export const calls: string[] = [];
let tickets: Record<string, { asked: number; written: number }> = {};
let state = 'open';
let n = 0;
export const shop = {
  subs: [] as Row[],
  invoices: [] as Row[],
  sessions: [] as Row[],
  intents: {} as Row,
  accounts: {} as Row,
  refunds: [] as Row[],
};
/** Runs before the next answer to `what`, to put something in between. */
export const before: Record<string, (() => unknown) | undefined> = {};
const between = async (what: string) => {
  const run = before[what];
  before[what] = undefined;
  await run?.();
};

export function reset() {
  for (const k in tables) delete tables[k];
  for (const k in alerts) delete alerts[k];
  for (const k in before) delete before[k];
  calls.length = 0;
  tickets = {};
  state = 'open';
  Object.assign(shop, {
    subs: [],
    invoices: [],
    sessions: [],
    intents: {},
    accounts: {},
    refunds: [],
  });
}
export const setState = (s: string) => (state = s);
const rows = (t: string) => (tables[t] ??= []);

function query(table: string) {
  let does: 'select' | 'update' | 'delete' | 'insert' = 'select';
  let patch: Row = {};
  let one = false;
  const tests: ((r: Row) => boolean)[] = [];
  const run = () => {
    const hit = rows(table).filter((r) => tests.every((t) => t(r)));
    if (does === 'update') hit.forEach((r) => Object.assign(r, patch));
    if (does === 'delete') tables[table] = rows(table).filter((r) => !hit.includes(r));
    if (does === 'insert') rows(table).push(patch);
    return { data: one ? (hit[0] ?? null) : hit, count: hit.length, error: null };
  };
  const q: any = {
    select: () => q,
    update: (p: Row) => ((does = 'update'), (patch = p), q),
    delete: () => ((does = 'delete'), q),
    insert: (p: Row) => ((does = 'insert'), (patch = p), q),
    upsert: (p: Row, { onConflict }: Row = {}) => {
      const keys = String(onConflict ?? '').split(',');
      if (!rows(table).some((r) => keys.every((k) => r[k] === p[k]))) rows(table).push({ ...p });
      return q;
    },
    eq: (k: string, v: any) => (tests.push((r) => r[k] === v), q),
    lt: (k: string, v: any) => (tests.push((r) => r[k] < v), q),
    in: (k: string, v: any[]) => (tests.push((r) => v.includes(r[k])), q),
    match: (m: Row) => (tests.push((r) => Object.entries(m).every(([k, v]) => r[k] === v)), q),
    not: (k: string) => (tests.push((r) => r[k] != null), q),
    or: (s: string) => {
      const any = s.split(',').map((x) => x.split('.eq.'));
      tests.push((r) => any.some(([k, v]) => r[k] === v));
      return q;
    },
    maybeSingle: () => ((one = true), q),
    then: (ok: any, no: any) => Promise.resolve(run()).then(ok, no),
  };
  return q;
}

const here = (id: string) => rows('profiles').some((p) => p.id === id);
/** As in the migration `payments_hold`, which has its own tests. */
const rpcs: Record<string, (a: Row) => any> = {
  sync_ticket: ({ fan, creator }) =>
    here(fan) && here(creator)
      ? ++(tickets[`${fan} ${creator}`] ??= { asked: 0, written: 0 }).asked
      : null,
  sync_write: ({ fan, creator, ticket, sub }) => {
    const t = tickets[`${fan} ${creator}`];
    if (ticket < t.written) return false;
    t.written = ticket;
    tables.subscriptions = rows('subscriptions').filter(
      (r) => !(r.fan_id === fan && r.creator_id === creator && (sub || !r.sample)),
    );
    if (sub)
      tables.subscriptions.push({
        ...{ fan_id: fan, creator_id: creator, sample: false, stripe_subscription_id: sub.id },
        ...{ status: sub.status, cancel_at_period_end: sub.ending, price_cents: sub.cents },
      });
    return true;
  },
  payments_state: () => state,
  raise_alert: ({ what }) => void (alerts[what] = (alerts[what] ?? 0) + 1),
};
export const db = {
  from: query,
  rpc: async (name: string, args: Row) => ({ data: rpcs[name](args ?? {}), error: null }),
  auth: { admin: { deleteUser: async () => (calls.push('user deleted'), { error: null }) } },
};

const list = (all: Row[]) => ({
  async *[Symbol.asyncIterator]() {
    yield* all.map((x) => structuredClone(x));
  },
});
const gone = () => Object.assign(new Error('No such thing'), { code: 'resource_missing' });
const find = (id: string) => {
  const sub = shop.subs.find((s) => s.id === id);
  if (!sub) throw gone();
  return sub;
};
const ALIVE = ['active', 'trialing', 'past_due'];

/** Somebody subscribes at Stripe, and has paid for `months` months. */
export function paid(
  fan: string,
  creator: string,
  { created = ++n, months = 1, status = 'active' } = {},
) {
  const id = `sub_${++n}`;
  shop.subs.push({
    ...{
      id,
      created,
      status,
      start_date: created,
      customer: `cus_${fan}`,
      cancel_at_period_end: false,
    },
    metadata: { fan_id: fan, creator_id: creator },
    items: { data: [{ price: { unit_amount: 700 }, current_period_end: created + 2_592_000 }] },
  });
  for (let i = 0; i < months; i++) {
    const pi = `pi_${++n}`;
    shop.intents[pi] = {
      latest_charge: {
        amount: 700,
        amount_refunded: 0,
        refunded: false,
        transfer: 'tr',
        application_fee: 'fee',
      },
    };
    shop.invoices.push({
      subscription: id,
      payments: { data: [{ status: 'paid', payment: { payment_intent: pi } }] },
    });
  }
  return id;
}

export class FakeStripe {
  static createFetchHttpClient = () => ({});
  static createSubtleCryptoProvider = () => ({});
  webhooks = { constructEventAsync: async (body: string) => JSON.parse(body) };
  subscriptions = {
    retrieve: async (id: string) => structuredClone(find(id)),
    list: ({ customer }: Row) => ({
      async *[Symbol.asyncIterator]() {
        const now = shop.subs.filter((s) => s.customer === customer && s.status !== 'canceled');
        const seen = structuredClone(now);
        await between('subscriptions.list');
        yield* seen;
      },
    }),
    cancel: async (id: string) => {
      await between('subscriptions.cancel');
      const sub = find(id);
      if (!ALIVE.includes(sub.status)) throw gone();
      sub.status = 'canceled';
      calls.push(`cancel ${id}`);
    },
    update: async (id: string, patch: Row) => Object.assign(find(id), patch),
  };
  invoices = {
    list: ({ subscription }: Row) =>
      list(shop.invoices.filter((i) => i.subscription === subscription)),
  };
  paymentIntents = { retrieve: async (id: string) => structuredClone(shop.intents[id]) };
  refunds = {
    create: async (p: Row, { idempotencyKey }: Row) => {
      if (shop.refunds.some((r) => r.key === idempotencyKey)) return;
      const c = shop.intents[p.payment_intent].latest_charge;
      c.amount_refunded += p.amount ?? c.amount - c.amount_refunded;
      c.refunded = c.amount_refunded === c.amount;
      shop.refunds.push({ ...p, key: idempotencyKey });
      return p;
    },
  };
  customers = { create: async ({ metadata }: Row) => ({ id: `cus_${metadata.profile_id}` }) };
  products = { create: async () => ({ id: 'prod' }) };
  prices = { create: async ({ unit_amount }: Row) => ({ id: `price_${unit_amount}` }) };
  checkout = {
    sessions: {
      list: ({ customer }: Row) =>
        list(shop.sessions.filter((s) => s.customer === customer && s.status === 'open')),
      expire: async (id: string) => {
        await between('sessions.expire');
        const s = shop.sessions.find((x) => x.id === id)!;
        if (s.status !== 'open') throw new Error('Only open ones can be expired');
        s.status = 'expired';
      },
      create: async (p: Row) => {
        const s = { ...p, id: `cs_${++n}`, status: 'open', url: `https://pay/${n}` };
        shop.sessions.push(s);
        return s;
      },
    },
  };
  v2 = {
    core: {
      accounts: {
        retrieve: async (id: string) => ({
          configuration: {
            recipient: {
              capabilities: { stripe_balance: { stripe_transfers: { status: shop.accounts[id] } } },
            },
          },
          requirements: { entries: [] },
        }),
      },
    },
  };
}
