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
  transfers: {} as Row,
  fees: {} as Row,
  disputes: [] as Row[],
  events: [] as Row[],
  payouts: [] as Row[],
  balance: 0,
  endpoints: [] as Row[],
  portals: [] as Row[],
  settings: {} as Row,
  /** What each customer typed at checkout. */
  emails: {} as Row,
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
  who = 'ann';
  Object.assign(shop, {
    subs: [],
    invoices: [],
    sessions: [],
    intents: {},
    accounts: {},
    refunds: [],
    transfers: {},
    fees: {},
    disputes: [],
    events: [],
    payouts: [],
    balance: 0,
    endpoints: [],
    portals: [],
    settings: {},
    emails: {},
  });
}
let who = 'ann';
export const user = () => who;
export const setUser = (id: string) => (who = id);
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
    order: () => q,
    range: () => q,
    maybeSingle: () => ((one = true), q),
    then: (ok: any, no: any) => Promise.resolve(run()).then(ok, no),
  };
  return q;
}

const here = (id: string) => rows('profiles').some((p) => p.id === id);
const page = (p?: Row) => (p ? { id: p.id, link: p.id, recipes: rows('recipes') } : null);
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
        current_period_end: new Date(sub.ends * 1000).toISOString(),
      });
    return true;
  },
  payments_state: () => state,
  use_up: () => rows('sessions_today').push({}) <= 10,
  stripe_secrets: () => rows('secrets')[0] ?? {},
  keep_stripe_secret: ({ called, secret }) => {
    if (!rows('secrets').length) rows('secrets').push({});
    rows('secrets')[0][called] = secret;
  },
  next_setup: () => 1,
  setup_done: ({ said }) => void (tables.setup = [said]),
  days_to_refund: () => rows('days').filter((d) => !d.done),
  days_done: () => void (rows('days')[0].done = true),
  ask_refund: (r) => void rows('asked').push({ id: rows('asked').length + 1, ...r }),
  gone_by_now: () =>
    rows('profiles').flatMap((p) =>
      p.leaving_at && Date.parse(p.leaving_at) < Date.now() ? p.id : [],
    ),
  next_check: () => (rows('check').some((c) => !c.said) ? 1 : null),
  check_done: ({ said }) => void Object.assign(rows('check')[0], { said }),
  never_came: ({ ids }) =>
    ids.filter((id: string) => !rows('stripe_events').some((e) => e.id === id)),
  untold: () => rows('untold').splice(0),
  not_told: ({ whats }) =>
    void rows('untold').push(...whats.map((what: string) => ({ what, words: '' }))),
  is_barred: ({ fan, creator }) =>
    rows('barred').some((b) => b.fan === fan && b.creator === creator),
  bar: (b) => void rows('barred').push(b),
  // As in the migration `money_back`.
  keep_money_back: ({ row_ }) => {
    const was = rows('back').find((b) => b.charge === row_.charge);
    if (was) Object.assign(was, row_, { again: was.again ?? row_.again });
    else rows('back').push(row_);
  },
  sent_again: ({ of_charge }) => rows('back').find((b) => b.charge === of_charge)?.again ?? null,
  unsettled: () => rows('back').flatMap((b) => (b.settled ? [] : b.charge)),
  next_refunds: () => rows('asked').filter((a) => !a.done),
  refund_done: ({ which, ...said }) =>
    Object.assign(
      rows('asked').find((a) => a.id === which)!,
      said,
    ),
  // As in the migration `web_join`, which has its own tests.
  person_by_email: ({ address }) =>
    rows('users').find((u) => u.email === address.trim().toLowerCase())?.id ?? null,
  web_sub: ({ sub }) => {
    const w = rows('web').find((x) => x.id === sub);
    return w ? { ...w, settled: Boolean(w.settled) } : null;
  },
  web_claim: ({ sub, customer, person, creator, free_days }) => {
    if (!rows('web').some((x) => x.id === sub)) {
      const pair = (r: Row) => r.fan_id === person && r.creator_id === creator;
      const c = rows('profiles').find((p) => p.id === creator);
      const verdict =
        person === creator
          ? 'self'
          : !c || c.leaving_at || c.suspended_at || rpcs.is_barred({ fan: person, creator })
            ? 'gone'
            : rows('subscriptions').some(pair)
              ? 'already'
              : free_days && rows('past_subscriptions').some(pair)
                ? 'trial'
                : 'in';
      rows('web').push({ id: sub, person, creator, verdict });
      rows('customers').push({ id: customer, profile_id: person });
    }
    return rpcs.web_sub({ sub });
  },
  web_settle: ({ sub, said }) => {
    const w = rows('web').find((x) => x.id === sub)!;
    if (w.settled) return false;
    return Object.assign(w, { verdict: said, settled: true }).settled;
  },
  web_try: ({ who, what, most }) =>
    rows('tries').push({ who, what }) &&
    rows('tries').filter((t) => t.who === who && t.what === what).length <= most,
  link_page: ({ wanted }) => page(rows('profiles').find((p) => p.id === wanted)),
  preview_page: ({ token }) => (token === 'a'.repeat(64) ? page(rows('profiles')[1]) : null),
  runs_salt: () => false,
  manage_link: ({ person }) => (
    rows('links').push({ token: 'c'.repeat(64), person }),
    'c'.repeat(64)
  ),
  use_manage_link: ({ token }) => {
    const i = rows('links').findIndex((l) => l.token === token);
    return i < 0 ? null : rows('links').splice(i, 1)[0].person;
  },
  raise_alert: ({ what }) => void (alerts[what] = (alerts[what] ?? 0) + 1),
};
export const db = {
  from: query,
  rpc: async (name: string, args: Row) => ({ data: rpcs[name](args ?? {}), error: null }),
  auth: {
    admin: {
      createUser: async ({ email }: Row) => {
        await between('createUser');
        if (rows('users').some((u) => u.email === email))
          return { data: { user: null }, error: new Error('email_exists') };
        const id = email.split('@')[0];
        rows('users').push({ id, email });
        rows('profiles').push({ id, name: 'New cook' });
        return { data: { user: { id } }, error: null };
      },
      deleteUser: async () => (calls.push('user deleted'), { error: null }),
      getUserById: async (id: string) => ({ data: { user: { email: `${id}@example.com` } } }),
    },
  },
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
    transfer_data: { destination: 'acct_maria' },
    application_fee_percent: 17.89,
    latest_invoice: { created },
    items: { data: [{ price: { unit_amount: 700 }, current_period_end: created + 2_592_000 }] },
  });
  for (let i = 0; i < months; i++) {
    const pi = `pi_${++n}`;
    const transfer = `tr_${n}`;
    // $7: the creator gets $5.75, Salt $1.25 with Stripe's part in it.
    shop.transfers[transfer] = {
      id: transfer,
      amount: 700,
      amount_reversed: 0,
      destination: 'acct_maria',
    };
    shop.intents[pi] = {
      latest_charge: {
        ...{
          id: `ch_${n}`,
          amount: 700,
          amount_refunded: 0,
          paid: true,
          refunded: false,
          currency: 'usd',
        },
        ...{ transfer, application_fee: `fee_${n}`, application_fee_amount: 125, disputed: false },
      },
    };
    shop.fees[`fee_${n}`] = { amount_refunded: 0 };
    shop.invoices.push({
      subscription: id,
      amount_paid: 700,
      lines: { data: [{ period: { start: created, end: created + 2_592_000 } }] },
      payments: { data: [{ status: 'paid', payment: { payment_intent: pi } }] },
    });
  }
  return id;
}

export class FakeStripe {
  static createFetchHttpClient = () => ({});
  static createSubtleCryptoProvider = () => ({});
  static API_VERSION = '2026-12-16.endive';
  webhooks = {
    constructEventAsync: async (body: string, signature: string, secret: string) => {
      if (signature !== secret) throw new Error('No');
      return JSON.parse(body);
    },
  };
  webhookEndpoints = {
    list: () => list(shop.endpoints),
    create: async (p: Row) => {
      const made = { ...p, id: `we_${++n}`, status: 'enabled', secret: `whsec_${n}` };
      shop.endpoints.push(made);
      return made;
    },
    update: async (id: string, p: Row) =>
      Object.assign(
        shop.endpoints.find((e) => e.id === id)!,
        p,
      ),
    del: async (id: string) => (shop.endpoints = shop.endpoints.filter((e) => e.id !== id)),
  };
  billingPortal = {
    configurations: {
      list: () => list(shop.portals),
      create: async (p: Row) => {
        const made = { ...p, id: `bpc_${++n}` };
        shop.portals.push(made);
        return made;
      },
    },
    sessions: {
      create: async (p: Row) => ({ url: `https://billing/${p.customer}/${p.configuration}` }),
    },
  };
  balanceSettings = {
    retrieve: async () => ({ payments: shop.settings }),
    update: async ({ payments }: Row) => void Object.assign(shop.settings, payments),
  };
  accounts = { retrieve: async () => ({ charges_enabled: true, payouts_enabled: false }) };
  subscriptions = {
    retrieve: async (id: string) => structuredClone(find(id)),
    list: ({ customer, status, expand = [] }: Row) => ({
      async *[Symbol.asyncIterator]() {
        // Stripe refuses more.
        if (expand.some((e: string) => e.split('.').length > 4)) throw new Error('Too deep');
        const now = shop.subs.filter(
          (s) =>
            (!customer || s.customer === customer) &&
            (status === 'all' || (status ? s.status === status : s.status !== 'canceled')),
        );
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
    update: async (id: string, { metadata, cancel_at, ...patch }: Row) =>
      Object.assign(find(id), patch, cancel_at === '' && { cancel_at: null }, {
        metadata: { ...find(id).metadata, ...metadata },
      }),
  };
  invoices = {
    pay: async (id: string) => {
      calls.push(`pay ${id}`);
      shop.subs.forEach((s) => s.latest_invoice === id && (s.status = 'active'));
    },
    list: ({ subscription }: Row) =>
      list(shop.invoices.filter((i) => i.subscription === subscription)),
  };
  paymentIntents = { retrieve: async (id: string) => structuredClone(shop.intents[id]) };
  refunds = {
    list: ({ payment_intent }: Row) =>
      list(shop.refunds.filter((r) => r.payment_intent === payment_intent)),
    create: async (p: Row, { idempotencyKey }: Row) => {
      const before = shop.refunds.find((r) => r.idempotencyKey === idempotencyKey);
      if (before) return before;
      const c = shop.intents[p.payment_intent].latest_charge;
      const amount = p.amount ?? c.amount - c.amount_refunded;
      const r = { ...p, amount, idempotencyKey, transfer_reversal: p.reverse_transfer && 'trr' };
      // Kept before anything else: a second one with this key at the same moment is this one.
      shop.refunds.push(r);
      try {
        if (p.reverse_transfer) await this.#reverse(c.transfer, amount, p.refund_application_fee);
      } catch (e) {
        shop.refunds.splice(shop.refunds.indexOf(r), 1);
        throw e;
      }
      c.amount_refunded += amount;
      c.refunded = c.amount_refunded === c.amount;
      return r;
    },
  };
  /** Takes it back from the creator; `before.reverse` can say their balance is too small. */
  #reverse = async (id: string, amount: number, fee: boolean) => {
    await between('reverse');
    const t = shop.transfers[id];
    t.amount_reversed += amount;
    if (fee) shop.fees[id.replace('tr', 'fee')].amount_refunded += Math.round((125 * amount) / 700);
  };
  charges = {
    retrieve: async (id: string) => {
      const c = Object.values(shop.intents).find((i: any) => i.latest_charge.id === id) as Row;
      const charge = structuredClone(c.latest_charge);
      return {
        ...charge,
        transfer: charge.transfer && structuredClone(shop.transfers[charge.transfer]),
      };
    },
  };
  transfers = {
    retrieve: async (id: string) => structuredClone(shop.transfers[id]),
    list: ({ transfer_group }: Row) =>
      list(
        Object.values(shop.transfers).filter(
          (t: any) => t.transfer_group === transfer_group,
        ) as Row[],
      ),
    createReversal: async (id: string, p: Row) =>
      this.#reverse(id, p.amount, p.refund_application_fee),
    create: async (p: Row) => (shop.transfers[`tr_again${++n}`] = { ...p, id: `tr_again${n}` }),
  };
  events = { list: () => list(shop.events) };
  balance = {
    retrieve: async () => ({ available: [{ amount: shop.balance, currency: 'usd' }], pending: [] }),
  };
  payouts = { list: async () => ({ data: shop.payouts }) };
  applicationFees = { retrieve: async (id: string) => shop.fees[id] };
  disputes = { list: ({ charge }: Row) => list(shop.disputes.filter((d) => d.charge === charge)) };
  invoicePayments = {
    list: async ({ payment }: Row) => ({
      data: shop.invoices
        .filter((i) => i.payments.data[0].payment.payment_intent === payment.payment_intent)
        .map((i) => ({
          invoice: { parent: { subscription_details: { subscription: i.subscription } } },
        })),
    }),
  };
  customers = {
    retrieve: async (id: string) => ({ id, email: shop.emails[id] }),
    create: async ({ metadata }: Row) => ({ id: `cus_${metadata.profile_id}` }),
  };
  products = { create: async () => ({ id: 'prod' }), update: async () => {} };
  prices = { create: async ({ unit_amount }: Row) => ({ id: `price_${unit_amount}` }) };
  checkout = {
    sessions: {
      list: ({ customer }: Row) =>
        list(
          shop.sessions.filter(
            (s) => (!customer || s.customer === customer) && s.status === 'open',
          ),
        ),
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

/** A payment of this subscription, and what the creator has of it. */
export const paymentOf = (sub: string) => {
  const pi = shop.invoices.find((i) => i.subscription === sub)!.payments.data[0].payment
    .payment_intent;
  return { pi, charge: shop.intents[pi].latest_charge as Row };
};
export const creatorHas = () =>
  Object.values(shop.transfers).reduce((sum: number, t: any) => {
    if (!('amount_reversed' in t)) return sum + t.amount;
    const fee = 125 - shop.fees[t.id.replace('tr', 'fee')].amount_refunded;
    return sum + t.amount - t.amount_reversed - fee;
  }, 0);
