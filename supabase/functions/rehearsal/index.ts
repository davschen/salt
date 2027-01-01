// Tries every payment case in Stripe's sandbox, with test clocks, through our own functions (scripts/rehearse.mjs has the
// cases). Only on the test copy with a sandbox key; only this repository's own workflow can call it, with the token
// GitHub signs for it; and it only touches the people it made itself.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import Mux from 'npm:@mux/mux-node@15.5.1';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.10.0';

import { setPayouts } from '../_shared/accounts.ts';
import { admin } from '../_shared/admin.ts';
import { signCode } from '../_shared/secret.ts';
import { isMonthly } from '../_shared/payout-needs.ts';
import { effectiveFee } from '../_shared/pricing.ts';
import { COPY, json, pricesFor, stripe } from '../_shared/stripe.ts';
import { termsOf } from '../_shared/subscriptions.ts';

const GITHUB = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new URL(`${GITHUB}/.well-known/jwks`));
async function allowed(req: Request, workflow: string) {
  try {
    const { payload } = await jwtVerify((req.headers.get('x-github') ?? '').trim(), keys, {
      issuer: GITHUB,
      audience: 'salt-rehearsal',
    });
    return (
      payload.repository === 'davschen/salt' &&
      payload.repository_owner === 'davschen' &&
      ['push', 'workflow_dispatch'].includes(String(payload.event_name)) &&
      String(payload.workflow_ref).startsWith(`davschen/salt/.github/workflows/${workflow}.yml@`)
    );
  } catch {
    return false;
  }
}

/**
 * One question to Together AI, whose key is only here, for the splitter's scorecard (split-test.yml). The question goes to
 * their US address as it is and the answer comes back as it's written. Nothing of either is logged.
 */
async function together(body: unknown, timed = false) {
  const began = Date.now();
  const key = Deno.env.get('TOGETHER_API_KEY') ?? '';
  const res = await fetch('https://us-api.together.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${key.trim()}`,
    },
    body: JSON.stringify(body),
  });
  const headers: Record<string, string> = {
    'content-type': res.headers.get('content-type') ?? 'application/json',
  };
  // Refused: whether there is a key at all, and whether their other address takes it (asked for its list of models,
  // with nothing sent). Never the key.
  if (res.status === 401) {
    const other = await fetch('https://api.together.ai/v1/models', {
      headers: { authorization: `Bearer ${key.trim()}` },
    });
    await other.body?.cancel();
    headers['x-about-the-key'] = !key.trim()
      ? 'missing'
      : `there${key === key.trim() ? '' : ', with spaces around it'}; api.together.ai answers ${other.status}`;
  }
  // Or the whole answer with when its first step and its end came in, measured here: on its way out to the scorecard a
  // streamed answer arrives in one piece.
  if (timed && res.ok) {
    let sse = '';
    let words = '';
    let rest = '';
    let first = 0;
    for await (const piece of res.body!.pipeThrough(new TextDecoderStream())) {
      sse += piece;
      const lines = (rest + piece).split('\n');
      rest = lines.pop()!;
      for (const l of lines)
        if (l.startsWith('data: {'))
          words += JSON.parse(l.slice(6)).choices?.[0]?.delta?.content ?? '';
      if (!first && /"step"[^\n]*\n/.test(words)) first = Date.now() - began;
    }
    return json({ first, total: Date.now() - began, sse });
  }
  return new Response(res.body, { status: res.status, headers });
}

const URL_ = Deno.env.get('SUPABASE_URL')!;
const PUBLIC =
  JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_ANON_KEY') ??
  '';
/** Resend takes these and sends them nowhere, so nothing bounces. */
const address = (name: string) =>
  `delivered+rehearsal-${name}-${crypto.randomUUID().slice(0, 8)}@resend.dev`;
const isOurs = (email?: string) => /^delivered\+rehearsal-.*@resend\.dev$/.test(email ?? '');
const s = stripe!;
const include = ['configuration.recipient' as const, 'requirements' as const];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// deno-lint-ignore no-explicit-any
type Asked = Record<string, any>;
const must = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data;
};

/** Somebody who's only here for the rehearsal. */
async function person(name: string) {
  const email = address(name);
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const id = data.user!.id;
  must(
    await admin
      .from('profiles')
      .update({ name: `Rehearsal ${name}` })
      .eq('id', id),
  );
  return id;
}
/** Nobody else's account can be touched from here. */
async function ours(id: string) {
  const { data } = await admin.auth.admin.getUserById(id);
  const email = data.user?.email;
  if (!email || !isOurs(email)) throw new Error('Not from the rehearsal');
  return email;
}

/** A creator Stripe can pay, with a paid recipe nobody sees (it has no video). */
async function creator() {
  const id = await person('creator');
  must(await admin.from('profiles').update({ price_cents: 700 }).eq('id', id));
  const made = await s.v2.core.accounts.create({
    ...{ contact_email: 'rehearsal@example.com', display_name: 'Rehearsal', dashboard: 'none' },
    defaults: {
      profile: { product_description: 'Recipe videos on Salt' },
      responsibilities: { fees_collector: 'application', losses_collector: 'application' },
    },
    configuration: {
      recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
    },
    identity: {
      ...{ country: 'us', entity_type: 'individual' },
      individual: {
        ...{ given_name: 'Jenny', surname: 'Rosen', email: 'rehearsal@example.com' },
        ...{ phone: '+10000000000', date_of_birth: { day: 1, month: 1, year: 1901 } },
        address: {
          ...{ line1: 'address_full_match', city: 'San Francisco', state: 'CA' },
          ...{ postal_code: '94111', country: 'us' },
        },
        id_numbers: [{ type: 'us_ssn', value: '000000000' }],
      },
      attestations: {
        terms_of_service: {
          account: { date: new Date().toISOString(), ip: '8.8.8.8', user_agent: 'rehearsal' },
        },
      },
    },
    metadata: { rehearsal: 'yes' },
    include,
  });
  must(
    await admin
      .from('billing')
      .upsert({ profile_id: id, stripe_account_id: made.id }, { onConflict: 'profile_id' }),
  );
  // As our own server does it, before there's a bank account.
  const { payouts, debit_negative_balances: owes } = await setPayouts(s, made.id);
  await s.accounts.createExternalAccount(made.id, { external_account: 'btok_us_verified' });
  let status;
  for (let i = 0; i < 40 && status !== 'active'; i++) {
    await wait(2000);
    const now = await s.v2.core.accounts.retrieve(made.id, { include });
    status = now.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
  }
  must(await admin.from('profiles').update({ payouts_ready: true }).eq('id', id));
  must(
    await admin
      .from('recipes')
      .insert({ creator_id: id, title: 'Rehearsal', duration: 30, access: 'paid' }),
  );
  // Refunds and won disputes need money in Salt's own balance.
  const { available } = await s.balance.retrieve();
  if ((available.find((b) => b.currency === 'usd')?.amount ?? 0) < 10_000)
    await s.paymentIntents.create({
      ...{
        amount: 50_000,
        currency: 'usd',
        payment_method: 'pm_card_bypassPending',
        confirm: true,
      },
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
    });
  return { id, account: made.id, status, monthly: isMonthly(payouts?.schedule), owes };
}

/** A fan with a card, on a clock of their own unless `clock` is false. */
async function fan({ name = 'fan', card = 'pm_card_visa', clock = true }: Asked) {
  const id = await person(name);
  const time = clock
    ? await s.testHelpers.testClocks.create({
        ...{ frozen_time: Math.floor(Date.now() / 1000), name: `rehearsal ${name}` },
      })
    : null;
  const customer = await s.customers.create({
    ...{ email: await ours(id), metadata: { profile_id: id, rehearsal: 'yes' } },
    ...(time && { test_clock: time.id }),
  });
  await give(customer.id, card);
  must(
    await admin
      .from('billing')
      .upsert({ profile_id: id, stripe_customer_id: customer.id }, { onConflict: 'profile_id' }),
  );
  return { id, customer: customer.id, clock: time?.id ?? null };
}
async function give(customer: string, card: string) {
  const pm = await s.paymentMethods.attach(card, { customer });
  await s.customers.update(customer, { invoice_settings: { default_payment_method: pm.id } });
}

/** What Stripe's checkout does once somebody pays, with the terms `subscribe` gives it. */
async function pay({ fan, creator, customer, trial = 0, web = false }: Asked) {
  if (!web) await ours(fan);
  const c = must(
    await admin
      .from('profiles')
      .select('id,name,price_cents,fee_percent,fee_until')
      .eq('id', creator)
      .single(),
  ) as Asked;
  const { month, account } = await pricesFor(s, admin, c as never);
  const fee = effectiveFee(c.fee_percent ?? 10, c.fee_until, new Date().toISOString().slice(0, 10));
  const sub = await s.subscriptions.create({
    ...{ customer, items: [{ price: month }] },
    ...termsOf({
      meta: web ? { web: 'yes', creator_id: creator } : { fan_id: fan, creator_id: creator },
      ...{ trial, fee, cents: c.price_cents, account },
    }),
  });
  return { id: sub.id, status: sub.status };
}

/**
 * Paid on a creator's page by somebody who isn't signed in: another customer, with the address they typed (one of ours).
 * `as`: the address of somebody who has an account, in capitals as people do. Else one nobody has.
 */
async function web({ as: known, creator, trial }: Asked) {
  const email = known ? (await ours(known)).toUpperCase() : address('web');
  const customer = await s.customers.create({ email, metadata: { rehearsal: 'yes' } });
  await give(customer.id, 'pm_card_visa');
  const { id } = await pay({ creator, customer: customer.id, trial, web: true });
  return { email, customer: customer.id, sub: id };
}

/** Calls one of our functions the way the app does, signed in as somebody of ours. */
async function as({ who, fn, method = 'POST', body = {} }: Asked) {
  const email = await ours(who);
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (link.error) throw link.error;
  const app = createClient(URL_, PUBLIC, { auth: { persistSession: false } });
  const { data, error } = await app.auth.verifyOtp({
    ...{ token_hash: link.data.properties.hashed_token, type: 'magiclink' },
  });
  if (error) throw error;
  const res = await fetch(`${URL_}/functions/v1/${fn}`, {
    method,
    headers: {
      ...{ Authorization: `Bearer ${data.session!.access_token}`, apikey: PUBLIC },
      'Content-Type': 'application/json',
    },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

/** Everything about one fan: our rows, their subscriptions at Stripe, and where the money of each payment is. */
async function state({ fan, customer }: Asked) {
  await ours(fan).catch(() => null);
  const rows = must(await admin.from('subscriptions').select('*').eq('fan_id', fan));
  const { data: subs } = await s.subscriptions.list({ customer, status: 'all', limit: 100 });
  const { data: charges } = await s.charges.list({
    ...{ customer, limit: 100 },
    expand: ['data.transfer', 'data.application_fee'],
  });
  return {
    rows,
    subs: subs.map((x) => ({
      ...{ id: x.id, status: x.status, ending: x.cancel_at_period_end },
      ...{ fee: x.application_fee_percent, ends: x.items.data[0].current_period_end },
    })),
    charges: charges.map((c) => {
      const t = c.transfer as Asked | null;
      const f = c.application_fee as Asked | null;
      return {
        ...{ id: c.id, payment: c.payment_intent, paid: c.paid, amount: c.amount },
        ...{ refunded: c.amount_refunded, disputed: c.disputed },
        /** What the creator has of it now. */
        creator: t ? t.amount - t.amount_reversed - (f ? f.amount - f.amount_refunded : 0) : 0,
      };
    }),
  };
}

/** Sends messages Stripe already sent once more, signed as Stripe does, in the order asked for. */
async function resend({ events, twice }: Asked) {
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;
  const said = [];
  for (const id of events) {
    // As new ones, unless it's about the same message twice.
    if (!twice) must(await admin.from('stripe_events').delete().eq('id', id));
    const payload = JSON.stringify(await s.events.retrieve(id));
    const signature = await s.webhooks.generateTestHeaderStringAsync({ payload, secret });
    const res = await fetch(`${URL_}/functions/v1/stripe-webhook`, {
      ...{ method: 'POST', body: payload, headers: { 'stripe-signature': signature } },
    });
    said.push({ status: res.status, ...(await res.json()) });
  }
  return said;
}

/** A sign-in code we know, for somebody of ours: as function `code` keeps it, without the email. */
async function code({ who, name, digits }: Asked) {
  const email = who ? await ours(who) : address(name);
  must(await admin.rpc('code_sent', { address: email, signed: await signCode(email, digits) }));
  return email;
}

const mux = () =>
  new Mux({
    tokenId: Deno.env.get('MUX_TOKEN_ID')!,
    tokenSecret: Deno.env.get('MUX_TOKEN_SECRET')!,
  });
/** How the uploads made here are told from anybody's. */
const TRIED = 'salt-rehearsal';

const acts: Record<string, (asked: Asked) => Promise<unknown>> = {
  code,
  /** An address for a video, like the app's, to try going on after a drop. */
  upload: async () => {
    const { id, url } = await mux().video.uploads.create({
      ...{ cors_origin: '*', timeout: 604_800 },
      new_asset_settings: { playback_policy: ['signed'], passthrough: TRIED },
    });
    return { id, url };
  },
  /** What came of it, and it's gone. */
  uploaded: async ({ id }) => {
    const { status, asset_id } = await mux().video.uploads.retrieve(id);
    if (!asset_id) return { status };
    const asset = await mux().video.assets.retrieve(asset_id);
    if (asset.passthrough !== TRIED) throw new Error('Not from the rehearsal');
    // Until it's looked at it can't go.
    if (asset.status === 'preparing') return { status: 'preparing' };
    await mux().video.assets.delete(asset_id);
    return { status };
  },
  creator,
  fan,
  pay,
  web,
  /** Whose address this is, and what became of a payment on the web. */
  whose: async ({ email, sub }) => ({
    id: must(await admin.rpc('person_by_email', { address: email })),
    said: must(await admin.rpc('web_sub', { sub })),
  }),
  /** Subscribe on a page, as a stranger would tap it. */
  tap: async (body) => {
    const res = await fetch(`${URL_}/functions/v1/join`, {
      ...{ method: 'POST', headers: { 'Content-Type': 'application/json' } },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  },
  as,
  state,
  resend,
  /** The creator's payouts go to another bank. */
  bank: async ({ account }) =>
    (await s.accounts.createExternalAccount(account, { external_account: 'btok_us_verified' })).id,
  card: async ({ customer, card }) => (await give(customer, card), {}),
  advance: async ({ clock, to }) => ({
    status: (await s.testHelpers.testClocks.advance(clock, { frozen_time: to })).status,
  }),
  clock: async ({ clock }) => {
    const { status, frozen_time: now } = await s.testHelpers.testClocks.retrieve(clock);
    return { status, now };
  },
  events: async ({ about, types, account }) => {
    const { data } = await s.events.list(
      { types, limit: 100 },
      account && { stripeAccount: account },
    );
    return data
      .filter((e) => JSON.stringify(e.data.object).includes(about))
      .map((e) => ({ id: e.id, type: e.type, created: e.created }));
  },
  heard: async ({ ids }) => must(await admin.rpc('never_came', { ids })),
  /** A row of ours, changed as no function would, to see it put right. */
  spoil: async ({ fan, change }) => {
    await ours(fan);
    const rows = admin.from('subscriptions');
    must(await (change ? rows.update(change) : rows.delete()).eq('fan_id', fan));
    return {};
  },
  sample: async ({ fan, creator, stripe_subscription_id = null }) => {
    await ours(fan);
    must(
      await admin.from('subscriptions').insert({
        ...{ fan_id: fan, creator_id: creator, plan: 'month', stripe_subscription_id },
        sample: !stripe_subscription_id,
      }),
    );
    return {};
  },
  creatorIs: async ({ creator, change }) => {
    await ours(creator);
    must(await admin.from('profiles').update(change).eq('id', creator));
    return must(
      await admin.from('profiles').select('fee_percent,leaving_at').eq('id', creator).maybeSingle(),
    );
  },
  there: async ({ id }) =>
    must(await admin.from('profiles').select('id,leaving_at').eq('id', id).maybeSingle()),
  sessions: async ({ customer }) =>
    (await s.checkout.sessions.list({ customer, limit: 20 })).data.map(({ id, status }) => ({
      id,
      status,
    })),
  /** Refunds one payment through the queue the planner uses, or in Stripe's dashboard's way. */
  refund: async ({ payment, cents = null, dashboard }) => {
    if (dashboard) return (await s.refunds.create({ payment_intent: payment })).status;
    must(await admin.rpc('ask_refund', { payment, why: 'rehearsal', cents }));
    return (await fetch(`${URL_}/functions/v1/money`, { method: 'POST', body: '{}' })).json();
  },
  win: async ({ charge }) => {
    const { data } = await s.disputes.list({ charge });
    const d = await s.disputes.update(data[0].id, {
      ...{ evidence: { uncategorized_text: 'winning_evidence' }, submit: true },
    });
    return d.status;
  },
  /** What the creator got again after a dispute was won. */
  again: async ({ charge }) =>
    (await s.transfers.list({ transfer_group: `won-${charge}` })).data.map((t) => t.amount),
  /** As Stripe's own page cancels: with a date. */
  cancelOnline: async ({ sub }) =>
    Boolean((await s.subscriptions.update(sub, { cancel_at: 'min_period_end' })).cancel_at),
  /** The link from the email, used twice. */
  manage: async ({ person: id }) => {
    await ours(id);
    const token = must(await admin.rpc('manage_link', { person: id }));
    const open = async (body: object) => {
      const res = await fetch(`${URL_}/functions/v1/manage`, {
        ...{ method: 'POST', headers: { 'Content-Type': 'application/json' } },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    };
    return [
      await open({ token }),
      await open({ token }),
      await open({ email: 'nobody@example.com' }),
    ];
  },
  stop: async ({ sub }) => (await s.subscriptions.cancel(sub)).status,
  barred: async ({ fan, creator }) => must(await admin.rpc('is_barred', { fan, creator })),
  check: async () => (must(await admin.rpc('ask_check')), {}),
  run: async ({ fn }) => {
    if (!['fee-reset', 'money'].includes(fn)) throw new Error('Not that one');
    return (await fetch(`${URL_}/functions/v1/${fn}`, { method: 'POST', body: '{}' })).json();
  },
  /** Takes away everything any rehearsal made, also one that stopped halfway. */
  tidy: async ({ clocks = [], customers = [] }) => {
    const left: string[] = [];
    const quietly = (what: string, work: Promise<unknown>) =>
      work.catch((e) => left.push(`${what}: ${String(e.message).slice(0, 120)}`));
    for await (const c of s.testHelpers.testClocks.list({ limit: 100 }))
      if (c.name?.startsWith('rehearsal ') || clocks.includes(c.id))
        await quietly(c.id, s.testHelpers.testClocks.del(c.id));
    for await (const c of s.customers.list({ limit: 100 }))
      if (c.metadata.rehearsal || customers.includes(c.id))
        await quietly(c.id, s.customers.del(c.id));
    let people = 0;
    for (let page = 1; ; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const u of data.users) {
        if (!isOurs(u.email)) continue;
        people++;
        const { data: b } = await admin
          .from('billing')
          .select('stripe_account_id,stripe_product_id')
          .eq('profile_id', u.id)
          .maybeSingle();
        if (b?.stripe_account_id)
          await quietly(b.stripe_account_id, s.accounts.del(b.stripe_account_id));
        if (b?.stripe_product_id)
          await quietly(
            b.stripe_product_id,
            s.products.update(b.stripe_product_id, { active: false }),
          );
        await admin.from('profiles').delete().eq('id', u.id);
        await admin.auth.admin.deleteUser(u.id);
      }
      if (data.users.length < 1000) break;
    }
    return { people, left };
  },
};

export default {
  async fetch(req: Request) {
    if (COPY !== 'test' || !stripe) return json({ error: 'Only on the test copy' }, 403);
    const { act, ...asked } = await req.json().catch(() => ({}));
    // Each workflow gets its own things only.
    if (!(await allowed(req, act === 'together' ? 'split-test' : 'payments')))
      return json({ error: 'Only for our own workflow' }, 401);
    if (act === 'together') return together(asked.body, asked.timed);
    if (!acts[act]) return json({ error: 'No such act' }, 400);
    try {
      return json({ said: await acts[act](asked) });
    } catch (e) {
      return json({ error: `${act}: ${String((e as Error).message).slice(0, 400)}` }, 500);
    }
  },
};
