// Every payment case, tried in Stripe's sandbox with test clocks, through our own functions on the test copy. Runs in the
// `payments` workflow, which GitHub signs a token for (`rehearsal` function). What must be true is in docs/going-live.md,
// "Proven first". Writes payments.md and payments.json; ends with 1 when anything isn't as it must be.
import { writeFileSync } from 'node:fs';

const FUNCTION = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/rehearsal';
/** The key every copy of the app has (src/data/backend.ts). */
const PUBLIC = 'sb_publishable_217WNEUogr4uajlHGVqnpg_H0y-wVsG';
const DAY = 86_400;
const PRICE = 700;
/** Of $7 after Salt's 10% and Stripe's part. */
const CREATORS = 575;

let token;
let fresh = 0;
async function signed() {
  if (Date.now() - fresh < 180_000) return token;
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: bearer } = process.env;
  const res = await fetch(`${url}&audience=salt-rehearsal`, {
    headers: { Authorization: `Bearer ${bearer}` },
  });
  token = (await res.json()).value;
  fresh = Date.now();
  return token;
}
async function call(act, asked = {}) {
  const res = await fetch(FUNCTION, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-github': await signed() },
    body: JSON.stringify({ act, ...asked }),
  });
  const answer = await res.json().catch(() => ({ error: `${act}: ${res.status}` }));
  if (answer.error) throw new Error(answer.error);
  return answer.said;
}
const wait = (ms) => new Promise((next) => setTimeout(next, ms));
/** Asks until it's so. What it saw last is in the error. */
async function until(ask, so, what, seconds = 90) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const seen = await ask();
    if (so(seen)) return seen;
    if (Date.now() > end) throw new Error(`${what}. Seen: ${JSON.stringify(seen).slice(0, 700)}`);
    await wait(2500);
  }
}
const same = (seen, must, what) => {
  if (JSON.stringify(seen) !== JSON.stringify(must))
    throw new Error(`${what}: ${JSON.stringify(seen)}, not ${JSON.stringify(must)}`);
};

const rows = [];
async function proof(what, must, run) {
  const began = Date.now();
  try {
    const seen = await run();
    rows.push({ what, must, ok: true, seen: seen ?? 'as it must be' });
  } catch (e) {
    rows.push({ what, must, ok: false, seen: e.message });
  }
  const { ok, seen } = rows.at(-1);
  console.log(`${ok ? '✓' : '✗'} ${what} (${Math.round((Date.now() - began) / 1000)} s) ${seen}`);
}

const start = Math.floor(Date.now() / 1000);
const state = (f) => call('state', { fan: f.id, customer: f.customer });
const live = (s) => s.subs.filter((x) => ['active', 'trialing', 'past_due'].includes(x.status));
const subscribe = (f, c) =>
  call('as', {
    ...{ who: f.id, fn: 'subscribe' },
    body: { creatorId: c.id, plan: 'month', returnUrl: 'salt://back' },
  });
const pay = (f, c, more) =>
  call('pay', { fan: f.id, customer: f.customer, creator: c.id, ...more });
async function advance(f, days) {
  await call('advance', { clock: f.clock, to: start + Math.round(days * DAY) });
  await until(
    () => call('clock', { clock: f.clock }),
    (c) => c.status === 'ready',
    'The clock is stuck',
    240,
  );
}
const isIn = (f, seconds) =>
  until(
    () => state(f),
    (s) => s.rows.length === 1,
    'Not let in',
    seconds,
  );
const isOut = (f) =>
  until(
    () => state(f),
    (s) => !s.rows.length && !live(s).length,
    'Still in',
  );

/**
 * What Stripe's own page says, and a picture of it. It stops before the card: the page is guarded against robots, and
 * that's not ours to get around. A person pays there, in the app.
 */
async function lookAt(url) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    await page.goto(url, { waitUntil: 'load' });
    // The form is a frame of its own.
    return await until(
      async () => {
        const texts = await Promise.all(
          page
            .frames()
            .map((f) => f.evaluate(() => document.body?.innerText ?? '').catch(() => '')),
        );
        return texts.join(' ').replace(/\s+/g, ' ');
      },
      (text) => text.includes('Payment method') && text.includes('Subscribe to'),
      'The page didn’t come',
      60,
    );
  } finally {
    const [page] = browser.contexts()[0]?.pages() ?? [];
    await wait(3000);
    await page?.screenshot({ path: 'checkout.png', fullPage: true });
    await browser.close();
  }
}

async function main() {
  await call('tidy', {
    // The planner's, from trying by hand on 2026-12-26.
    clocks: ['clock_1Ur3L2Rpdo8KFZms6NiMX1ts'],
    customers: ['cus_VsMIx0KW0gvZ4k'],
  });
  const [maria, founder, leaver] = await Promise.all([
    call('creator'),
    call('creator'),
    call('creator'),
  ]);
  for (const c of [maria, founder, leaver])
    same([c.status, c.monthly, c.owes], ['active', true, true], 'Paid, monthly, can owe');

  /** Only the checkout page, to look at it quickly: [page] in the commit's message. */
  const never = process.env.ONLY === 'page' ? new Promise(() => {}) : null;
  const longest = (async () => {
    await never;
    const ann = await call('fan', { name: 'ann' });
    await proof('Subscribe', 'In within a few seconds; the creator gets $5.75 of $7', async () => {
      const { status, body } = await subscribe(ann, maria);
      if (status !== 200 || !body.url?.startsWith('https://checkout.stripe.com/'))
        throw new Error(`No checkout: ${status} ${JSON.stringify(body)}`);
      const began = Date.now();
      await pay(ann, maria);
      await isIn(ann, 30);
      const took = Math.round((Date.now() - began) / 1000);
      const { charges } = await state(ann);
      same(
        charges.map((c) => c.creator),
        [CREATORS],
        'The creator has',
      );
      same((await subscribe(ann, maria)).body, { subscribed: true }, 'Asked again');
      return `in after ${took} s; the creator has $5.75`;
    });
    await proof('It renews', 'New end date, the creator paid', async () => {
      const before = await state(ann);
      await advance(ann, 32);
      const after = await until(
        () => state(ann),
        (s) =>
          s.charges.filter((c) => c.paid).length === 2 &&
          s.rows[0]?.current_period_end !== before.rows[0].current_period_end,
        'Not renewed',
      );
      same(
        after.charges.map((c) => c.creator),
        [CREATORS, CREATORS],
        'The creator has',
      );
      same(Date.parse(after.rows[0].current_period_end) / 1000, after.subs[0].ends, 'The end date');
    });
    await proof('Messages twice, late and in the wrong order', 'Nothing changes', async () => {
      const [sub] = (await state(ann)).subs;
      const events = await call('events', {
        about: sub.id,
        types: ['customer.subscription.created', 'customer.subscription.updated', 'invoice.paid'],
      });
      const before = (await state(ann)).rows;
      const ids = events.map((e) => e.id);
      if (ids.length < 3) throw new Error(`Only ${ids.length} messages`);
      // Newest first is how Stripe lists them.
      const said = await call('resend', { events: ids });
      if (said.some((s) => s.status !== 200)) throw new Error(JSON.stringify(said));
      const twice = await call('resend', { events: ids.slice(0, 1), twice: true });
      same(twice[0].duplicate, true, 'The same one twice is left alone');
      same((await state(ann)).rows, before, 'Our row');
      return `${ids.length} messages again, newest first`;
    });
    await proof('The card is declined', 'Still in while Stripe tries again', async () => {
      await call('card', { customer: ann.customer, card: 'pm_card_chargeCustomerFail' });
      await advance(ann, 63);
      await until(
        () => state(ann),
        (s) => s.rows[0]?.status === 'past_due',
        'Not marked as declined',
      );
    });
    await proof('A new card, then', 'Paid at once, and all is well again', async () => {
      const { body } = await call('as', {
        ...{ who: ann.id, fn: 'subscribe', body: { card: true, returnUrl: 'salt://back' } },
      });
      if (!body.url?.startsWith('https://billing.stripe.com/'))
        throw new Error(JSON.stringify(body));
      await call('card', { customer: ann.customer, card: 'pm_card_visa' });
      const s = await until(
        () => state(ann),
        (x) => x.rows[0]?.status === 'active',
        'Still declined',
      );
      return `${s.charges.filter((c) => c.paid).length} months paid`;
    });
    await proof('Two weeks declined', 'Out, and Stripe stops trying', async () => {
      await call('card', { customer: ann.customer, card: 'pm_card_chargeCustomerFail' });
      await advance(ann, 93);
      await advance(ann, 115);
      const s = await state(ann);
      if (live(s).length)
        throw new Error(
          `Stripe still tries (${live(s)[0].status}): its setting "if all retries fail" has to be "cancel". Our own check ends it after 21 days.`,
        );
      await isOut(ann);
    });
  })();

  const two = (async () => {
    await never;
    const bo = await call('fan', { name: 'bo' });
    await proof('Two phones, two open checkouts', 'The first one is closed', async () => {
      await subscribe(bo, maria);
      await subscribe(bo, maria);
      same(
        (await call('sessions', { customer: bo.customer })).map((s) => s.status),
        ['open', 'expired'],
        'The checkouts',
      );
    });
    await proof(
      'Two payments at the same moment',
      'One subscription; the second comes back whole',
      async () => {
        await Promise.all([pay(bo, maria), pay(bo, maria)]);
        const s = await until(
          () => state(bo),
          (x) =>
            live(x).length === 1 &&
            x.rows.length === 1 &&
            x.charges.some((c) => c.refunded === PRICE),
          'Not put right',
        );
        same(s.rows[0].stripe_subscription_id, live(s)[0].id, 'Our row is the one that goes on');
        same(
          s.charges.map((c) => [c.refunded, c.creator]).sort(),
          [
            [0, CREATORS],
            [PRICE, 0],
          ].sort(),
          'The money',
        );
      },
    );
    await proof('Cancel', 'In until the end of the month, then out, no more payments', async () => {
      const { body } = await call('as', {
        who: bo.id,
        fn: 'subscribe',
        method: 'DELETE',
        body: { creatorId: maria.id },
      });
      same(body.endsAtPeriodEnd, true, 'The answer');
      const s = await until(
        () => state(bo),
        (x) => x.rows[0]?.cancel_at_period_end,
        'Not cancelled',
      );
      const paid = s.charges.length;
      await advance(bo, 32);
      await isOut(bo);
      same((await state(bo)).charges.length, paid, 'Payments');
    });
  })();

  const page = (async () => {
    const max = await call('fan', { name: 'max', clock: false });
    await proof(
      'The checkout page',
      'The creator, the price, a card, and the yes to renewing',
      async () => {
        const text = await lookAt((await subscribe(max, maria)).body.url);
        for (const said of [
          ...['Subscribe to Rehearsal creator on Salt', '$7.00 per month', 'Card'],
          'I agree that this renews by itself: $7 every month, until I cancel.',
        ])
          if (!text.includes(said))
            throw new Error(`It doesn’t say “${said}”: ${text.slice(0, 500)}`);
        const others = ['Klarna', 'Affirm', 'Cash App', 'Amazon Pay'].filter((o) =>
          text.includes(o),
        );
        same(others, [], 'Ways to pay we don’t want');
        return 'as it must be; paying there is for a person to try';
      },
    );
  })();

  const mind = (async () => {
    await never;
    const [nel, oz, pam] = await Promise.all(
      ['nel', 'oz', 'pam'].map((name) => call('fan', { name })),
    );
    await proof(
      'Cancels, and changes their mind',
      'It goes on, with nothing to pay until the month ends',
      async () => {
        await pay(nel, maria);
        await isIn(nel);
        const { status } = await call('as', {
          ...{ who: nel.id, fn: 'subscribe', method: 'DELETE', body: { creatorId: maria.id } },
        });
        same(status, 200, 'Cancelling');
        await until(
          () => state(nel),
          (s) => s.rows[0]?.cancel_at_period_end,
          'Not cancelled',
        );
        same((await subscribe(nel, maria)).body, { subscribed: true }, 'Subscribing again');
        const s = await state(nel);
        same(
          [s.rows[0].cancel_at_period_end, s.subs.length, s.charges.length],
          [false, 1, 1],
          'Now',
        );
        await advance(nel, 32);
        await until(
          () => state(nel),
          (x) => x.rows.length === 1 && x.charges.length === 2,
          'Not renewed',
        );
      },
    );
    await proof(
      'The bank wants a yes to a renewal',
      'Still in, and the app opens the page to give it',
      async () => {
        await pay(oz, maria);
        await isIn(oz);
        await call('card', { customer: oz.customer, card: 'pm_card_authenticationRequired' });
        await advance(oz, 32);
        await until(
          () => state(oz),
          (s) => s.rows[0]?.status === 'past_due',
          'Not waiting',
        );
        const { body } = await call('as', {
          ...{ who: oz.id, fn: 'subscribe', body: { card: true, returnUrl: 'salt://back' } },
        });
        if (!body.url?.startsWith('https://invoice.stripe.com/'))
          throw new Error(JSON.stringify(body));
      },
    );
    await proof(
      'The card is declined when the free trial ends',
      'Paid recipes close at once; subscribing again asks for a card; a new card opens them and the creator is paid',
      async () => {
        await pay(pam, maria, { trial: 7 });
        await isIn(pam);
        await call('card', { customer: pam.customer, card: 'pm_card_chargeCustomerFail' });
        await advance(pam, 7.2);
        const s = await until(
          () => state(pam),
          (x) => x.rows[0]?.status === 'unpaid',
          'Not marked as declined',
        );
        same(s.charges.filter((c) => c.paid).length, 0, 'Payments');
        const again = (await subscribe(pam, maria)).body.url;
        if (!again?.startsWith('https://billing.stripe.com/')) throw new Error(`Opens ${again}`);
        await call('card', { customer: pam.customer, card: 'pm_card_visa' });
        const after = await until(
          () => state(pam),
          (x) => x.rows[0]?.status === 'active',
          'Still declined',
        );
        same(
          after.charges.filter((c) => c.paid).map((c) => c.creator),
          [CREATORS],
          'The creator has',
        );
      },
    );
  })();

  const trial = (async () => {
    await never;
    const cy = await call('fan', { name: 'cy' });
    await proof(
      'Free trial, then the first payment',
      'In from the first day, one payment on the right day',
      async () => {
        await pay(cy, maria, { trial: 7 });
        const s = await isIn(cy);
        same([s.rows[0].status, s.charges.length], ['trialing', 0], 'In the trial');
        await advance(cy, 6);
        same((await state(cy)).charges.length, 0, 'Payments after 6 days');
        await advance(cy, 7.2);
        const after = await until(
          () => state(cy),
          (x) => x.rows[0]?.status === 'active',
          'Not active',
        );
        same(
          after.charges.map((c) => [c.amount, c.creator]),
          [[PRICE, CREATORS]],
          'Payments after 7 days',
        );
      },
    );
  })();

  const bank = (async () => {
    await never;
    await proof(
      'A creator’s other bank account',
      'Our server hears of it, and writes to them',
      async () => {
        await call('bank', { account: founder.account });
        const types = ['account.external_account.created'];
        const events = await until(
          () => call('events', { about: founder.account, types, account: founder.account }),
          (e) => e.length,
          'Stripe said nothing',
        );
        await until(
          () => call('heard', { ids: [events[0].id] }),
          (lost) => !lost.length,
          'Our server never took it',
          60,
        );
      },
    );
  })();

  const back = (async () => {
    await never;
    const [di, ed] = await Promise.all([call('fan', { name: 'di' }), call('fan', { name: 'ed' })]);
    await proof(
      'Refund',
      'The fan has it all; the creator’s part comes back from the creator',
      async () => {
        await pay(di, maria);
        const { charges } = await isIn(di);
        await call('refund', { payment: charges[0].payment, cents: 350 });
        const half = await until(
          () => state(di),
          (s) => s.charges[0].refunded === 350,
          'No part of it back',
        );
        await call('refund', { payment: charges[0].payment });
        const s = await until(
          () => state(di),
          (x) => x.charges[0].refunded === PRICE,
          'Not all of it back',
        );
        same(s.charges[0].creator, 0, 'The creator has');
        return `half: the creator has ${half.charges[0].creator} cents; all: 0`;
      },
    );
    await proof(
      'A refund made in Stripe’s dashboard',
      'The creator’s part comes back by itself',
      async () => {
        await pay(ed, maria);
        const { charges } = await isIn(ed);
        await call('refund', { payment: charges[0].payment, dashboard: true });
        await until(
          () => state(ed),
          (s) => s.charges[0].creator === 0,
          'The creator still has it',
        );
      },
    );
  })();

  const dispute = (async () => {
    await never;
    const fay = await call('fan', { name: 'fay', card: 'pm_card_createDispute' });
    let charge;
    await proof('Dispute', 'The creator’s part comes back; no further payments', async () => {
      await pay(fay, maria);
      const s = await until(
        () => state(fay),
        (x) =>
          x.charges[0]?.disputed && x.charges[0].creator === 0 && !live(x).length && !x.rows.length,
        'Not put right',
        150,
      );
      charge = s.charges[0].id;
      same(
        await call('barred', { fan: fay.id, creator: maria.id }),
        true,
        'No new one for these two',
      );
      same((await subscribe(fay, maria)).status, 400, 'Subscribing again');
    });
    await proof('A dispute that’s won', 'The creator gets it again', async () => {
      await call('win', { charge });
      const again = await until(
        () => call('again', { charge }),
        (a) => a.length,
        'Nothing sent again',
        150,
      );
      same(again, [CREATORS], 'The creator got');
    });
  })();

  const founding = (async () => {
    await never;
    await call('creatorIs', {
      creator: founder.id,
      change: { fee_percent: 0, fee_until: '2099-01-01' },
    });
    const [gus, hal] = await Promise.all([
      call('fan', { name: 'gus' }),
      call('fan', { name: 'hal' }),
    ]);
    await proof(
      'Founding months end',
      'Every subscription moves to 10%, also when one of them fails',
      async () => {
        await pay(gus, founder);
        const s = await isIn(gus);
        same([s.subs[0].fee, s.charges[0].creator], [7.89, 645], 'While founding');
        await call('sample', {
          fan: hal.id,
          creator: founder.id,
          stripe_subscription_id: 'sub_doesnotexist',
        });
        await call('creatorIs', { creator: founder.id, change: { fee_until: '2020-01-01' } });
        await call('run', { fn: 'fee-reset' });
        same((await state(gus)).subs[0].fee, 17.89, 'Salt’s part afterwards');
        same(
          (await call('creatorIs', { creator: founder.id, change: {} })).fee_percent,
          0,
          'Tried again tomorrow',
        );
        await call('spoil', { fan: hal.id });
      },
    );
  })();

  const price = (async () => {
    await never;
    await founding;
    const [quin, rob] = await Promise.all(['quin', 'rob'].map((name) => call('fan', { name })));
    await proof(
      'A creator changes their price',
      'Who pays keeps the old one, also when it renews; who’s new pays the new one',
      async () => {
        await pay(quin, founder);
        await isIn(quin);
        await call('creatorIs', { creator: founder.id, change: { price_cents: 900 } });
        await pay(rob, founder);
        await Promise.all([isIn(rob), advance(quin, 32)]);
        const old = await until(
          () => state(quin),
          (s) => s.charges.length === 2,
          'Not renewed',
        );
        same(
          old.charges.map((c) => [c.amount, c.creator]),
          [
            [PRICE, CREATORS],
            [PRICE, CREATORS],
          ],
          'The old price',
        );
        const now = await state(rob);
        same([now.charges[0].amount, now.charges[0].creator], [900, 748], 'The new price');
        same([old.rows[0].price_cents, now.rows[0].price_cents], [700, 900], 'Our rows');
      },
    );
  })();

  const missed = (async () => {
    await never;
    // The check would put right what that one leaves wrong on purpose.
    await founding;
    const ivy = await call('fan', { name: 'ivy', clock: false });
    await proof('Stripe can’t reach us', 'Everything catches up by itself', async () => {
      await pay(ivy, maria);
      await isIn(ivy);
      await call('spoil', { fan: ivy.id });
      same((await state(ivy)).rows, [], 'As if no message had come');
      await call('check');
      await isIn(ivy);
      await call('spoil', {
        fan: ivy.id,
        change: { price_cents: 100, cancel_at_period_end: true },
      });
      await call('check');
      await until(
        () => state(ivy),
        (s) => s.rows[0]?.price_cents === PRICE && !s.rows[0].cancel_at_period_end,
        'Not put right',
      );
    });
    await proof(
      'A fan deletes their account',
      'Every subscription of theirs ends, also one we don’t know of',
      async () => {
        await pay(ivy, founder);
        await until(
          () => state(ivy),
          (s) => s.rows.length === 2,
          'Not in both',
        );
        await call('spoil', { fan: ivy.id });
        const { body } = await call('as', { who: ivy.id, fn: 'account', method: 'DELETE' });
        same(body, { deleted: true, on: null }, 'The answer');
        same(live(await state(ivy)), [], 'What they still pay');
        same(await call('there', { id: ivy.id }), null, 'Their profile');
      },
    );
  })();

  const leaving = (async () => {
    await never;
    await founding;
    const [jo, kim, lou] = await Promise.all(
      ['jo', 'kim', 'lou'].map((name) => call('fan', { name })),
    );
    await proof(
      'A creator leaves',
      'Nobody pays for what they can’t get, and nobody loses what they paid for',
      async () => {
        await Promise.all([pay(jo, leaver), pay(kim, leaver)]);
        await Promise.all([isIn(jo), isIn(kim)]);
        const as = (method, body) => call('as', { who: leaver.id, fn: 'account', method, body });
        // Kim cancels first: that stays so whatever the creator does.
        await call('as', {
          who: kim.id,
          fn: 'subscribe',
          method: 'DELETE',
          body: { creatorId: leaver.id },
        });
        const asked = (await as('GET')).body;
        same(asked.subscribers, 2, 'How many');
        same((await as('DELETE')).body, { deleted: false, on: asked.on }, 'The answer');
        same((await state(jo)).subs[0].ending, true, 'No renewal');
        same((await subscribe(lou, leaver)).status, 400, 'Somebody new');
        await as('POST', { stay: true });
        same(
          [(await state(jo)).subs[0].ending, (await state(kim)).subs[0].ending],
          [false, true],
          'Staying after all',
        );
        same((await as('DELETE')).body.deleted, false, 'Leaving again');
        await Promise.all([advance(jo, 32), advance(kim, 32)]);
        await Promise.all([isOut(jo), isOut(kim)]);
        same((await state(jo)).charges.length, 1, 'Payments');
        await call('creatorIs', {
          creator: leaver.id,
          change: { leaving_at: new Date(Date.now() - 60_000).toISOString() },
        });
        await call('check');
        await until(
          () => call('there', { id: leaver.id }),
          (t) => t === null,
          'The creator is still there',
        );
      },
    );
  })();

  if (never) return page;
  const onTheWeb = (async () => {
    await never;
    /** Paid on the web, and what became of it. */
    const pays = async (asked) => {
      const paid = await call('web', { creator: maria.id, ...asked });
      const { id, said } = await until(
        () => call('whose', paid),
        (w) => w.said?.settled,
        'Never settled',
      );
      return { id, customer: paid.customer, sub: paid.sub, said: said.verdict };
    };
    await proof(
      'Subscribes on the web, and nobody knows them',
      'An account with that address, in, and the creator has their part',
      async () => {
        const new_ = await pays({});
        same(new_.said, 'in', 'What became of it');
        const s = await isIn(new_);
        same([s.rows[0].stripe_subscription_id, s.charges[0].creator], [new_.sub, CREATORS], 'In');
        // In the app they're subscribed already.
        same((await subscribe(new_, maria)).body, { subscribed: true }, 'In the app');
      },
    );
    await proof(
      'Subscribes on the web and in the app already',
      'The newer one ends and is paid back whole; the first goes on',
      async () => {
        const app = await call('fan', { name: 'rae', clock: false });
        const first = await pay(app, maria);
        await isIn(app);
        const again = await pays({ as: app.id });
        same([again.id, again.said], [app.id, 'already'], 'Whose, and what');
        const [one, two] = [await state(app), await state({ ...app, customer: again.customer })];
        same(
          [one.rows.length, one.rows[0].stripe_subscription_id],
          [1, first.id],
          'What they have',
        );
        same(
          [two.subs[0].status, two.charges[0].refunded, two.charges[0].creator],
          ['canceled', PRICE, 0],
          'The second',
        );
      },
    );
    await proof(
      'The free trial again, on the web',
      'It ends at once, and nothing is charged',
      async () => {
        const first = await pays({ trial: 7 });
        same(first.said, 'in', 'The first time');
        await call('stop', { sub: first.sub });
        await until(
          () => state(first),
          (s) => !s.rows.length,
          'The first didn’t end',
        );
        const again = await pays({ as: first.id, trial: 7 });
        same(again.said, 'trial', 'The second time');
        const s = await state({ ...first, customer: again.customer });
        same([s.rows.length, s.subs[0].status, s.charges.length], [0, 'canceled', 0], 'Then');
      },
    );
    await proof(
      'Cancels at cookwithsalt.com/subscriptions, and changes their mind in the app',
      'The link works once; the app says it ends; then it goes on without a payment',
      async () => {
        const kay = await pays({});
        await isIn(kay);
        const [opened, again, nobody] = await call('manage', { person: kay.id });
        if (!opened.body.pages?.[0]?.url.startsWith('https://billing.stripe.com/'))
          throw new Error(JSON.stringify(opened));
        same([again.status, nobody.body], [410, { ok: true }], 'Again, and somebody unknown');
        same(await call('cancelOnline', { sub: kay.sub }), true, 'Cancelled as Stripe’s page does');
        const ends = (yes) =>
          until(
            () => state(kay),
            (s) => s.rows[0]?.cancel_at_period_end === yes,
            yes ? 'The app doesn’t know' : 'It still ends',
          );
        await ends(true);
        same((await subscribe(kay, maria)).body, { subscribed: true }, 'Keeping it');
        same((await ends(false)).charges.length, 1, 'Payments');
      },
    );
    await proof('A creator pays on their own page', 'It ends, and the money is back', async () => {
      const self = await pays({ as: maria.id });
      same(self.said, 'self', 'What became of it');
      const s = await state(self);
      same([s.rows.length, s.charges[0].refunded], [0, PRICE], 'Then');
    });
    await proof(
      'A stranger taps Subscribe on the test copy',
      'No checkout: nobody meets test money',
      async () => {
        same((await call('tap', { link: 'maria' })).status, 403, 'By a link');
        same((await call('tap', { preview: '0'.repeat(64) })).status, 404, 'By a made-up look');
      },
    );
  })();

  // Not a payment either: the way in, which also opens somebody's payouts.
  const door = proof(
    'Six digits by email',
    'Ten wrong guesses end a code, from anywhere; a new one works once, also for a new address',
    async () => {
      await never;
      const at = FUNCTION.replace('/functions/v1/rehearsal', '');
      const post = async (path, body) => {
        const res = await fetch(`${at}${path}`, {
          ...{ method: 'POST', body: JSON.stringify(body) },
          headers: { 'content-type': 'application/json', apikey: PUBLIC },
        });
        return { status: res.status, body: await res.json().catch(() => null) };
      };
      const enter = (email, code) => post('/functions/v1/code', { email, code });
      const email = await call('code', { name: 'door', digits: '482913' });
      for (let n = 0; n < 10; n++)
        same((await enter(email, `10000${n}`)).status, 403, `Wrong guess ${n + 1}`);
      same((await enter(email, '482913')).status, 403, 'The right one after ten wrong ones');

      const other = await call('code', { name: 'way-in', digits: '730264' });
      const { status, body } = await enter(other.toUpperCase(), '730264');
      same(status, 200, 'The right one');
      const session = await post('/auth/v1/verify', { type: 'email', token_hash: body.token });
      same(session.body?.user?.email, other, 'Signed in as');
      same((await enter(other, '730264')).status, 403, 'The same one again');

      const third = await call('code', { name: 'asks', digits: '111111' });
      same((await post('/functions/v1/code', { email: third })).status, 429, 'Within a minute');
      const [name, host] = third.split('@');
      const mailed = await post('/functions/v1/code', { email: `${name}-new@${host}` });
      same([mailed.status, mailed.body], [200, { sent: true }], 'A real email');
    },
  );

  // Not a payment, but this is where the server lets a workflow in: a video goes on where it was (`uploadVideo`).
  const video = proof(
    'A video whose connection drops',
    'Mux says how much it has, and takes the rest; it keeps every 10 MB of what was cut',
    async () => {
      await never;
      const { id, url } = await call('upload');
      const size = 14_000_000;
      const bytes = Buffer.alloc(size, 7);
      const put = (body, headers) =>
        fetch(url, { method: 'PUT', body, headers, redirect: 'manual' });
      const drop = new AbortController();
      const some = new ReadableStream({
        async start(to) {
          to.enqueue(bytes.subarray(0, 12_000_000));
          await wait(4000);
          drop.abort();
        },
      });
      await fetch(url, {
        ...{ method: 'PUT', body: some, duplex: 'half', signal: drop.signal },
        headers: { 'content-range': `bytes 0-${size - 1}/${size}` },
      }).catch(() => {});
      const asked = await put('', { 'content-range': `bytes */${size}` });
      const there = Number(/-(\d+)$/.exec(asked.headers.get('range') ?? '')?.[1] ?? -1) + 1;
      same([asked.status, there], [308, 10_485_760], 'How much is there');
      const rest = await put(bytes.subarray(there), {
        'content-range': `bytes ${there}-${size - 1}/${size}`,
      });
      same(rest.status, 200, `The rest from ${there}`);
      same((await put('', { 'content-range': `bytes */${size}` })).status, 200, 'Asked again');
      await until(
        () => call('uploaded', { id }),
        (s) => s.status === 'asset_created',
        'Mux has it',
      );
      return `Went on from ${there} of ${size} bytes`;
    },
  );

  const all = await Promise.allSettled([
    video,
    door,
    onTheWeb,
    longest,
    two,
    mind,
    price,
    trial,
    page,
    bank,
    back,
    dispute,
    founding,
    missed,
    leaving,
  ]);
  for (const { reason } of all)
    if (reason)
      rows.push({
        what: 'The rehearsal itself',
        must: 'runs to the end',
        ok: false,
        seen: reason.message,
      });
}

try {
  await main();
} catch (e) {
  rows.push({ what: 'The rehearsal itself', must: 'runs to the end', ok: false, seen: e.message });
  console.log(e);
} finally {
  const tidy = await call('tidy').catch((e) => ({ left: [e.message] }));
  rows.push({
    ...{ what: 'Tidied up', must: 'Nobody and nothing of it is left', ok: !tidy.left.length },
    seen: tidy.left.join('; ') || `${tidy.people} test people gone`,
  });
}
const cell = (text) => String(text).replace(/\|/g, '/').replace(/\s+/g, ' ');
const failed = rows.filter((r) => !r.ok).length;
writeFileSync(
  'payments.md',
  [
    ...[
      `${rows.length - failed} of ${rows.length} as they must be, ${new Date().toISOString().slice(0, 16)}Z`,
      '',
    ],
    ...['| What happens | What must be true afterwards | | Seen |', '|---|---|---|---|'],
    ...rows.map(
      (r) => `| ${cell(r.what)} | ${cell(r.must)} | ${r.ok ? '✓' : '**✗**'} | ${cell(r.seen)} |`,
    ),
  ].join('\n') + '\n',
);
writeFileSync('payments.json', JSON.stringify(rows, null, 2));
process.exitCode = failed ? 1 : 0;
