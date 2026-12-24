// One-off: rehearses payouts in Stripe's sandbox (docs/tasks/backend.md). Remove once done. Only
// this repository's split-test workflow can call it: it brings GitHub's own signed token.
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5';

import { stripe } from '../_shared/stripe.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const GITHUB = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new URL(`${GITHUB}/.well-known/jwks`));
async function allowed(req: Request) {
  const token = (req.headers.get('x-github') ?? '').trim();
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: GITHUB,
      audience: 'salt-rehearsal',
    });
    return payload.repository === 'davschen/salt' && payload.ref === 'refs/heads/split-test';
  } catch {
    return false;
  }
}

/** An account like a creator's with its onboarding link; then one that's verified, paid through. */
async function tryPayouts() {
  if (!stripe || !Deno.env.get('STRIPE_SECRET_KEY')?.startsWith('sk_test_'))
    throw new Error('Not the sandbox');
  const v2 = stripe.v2.core;
  const said: Record<string, unknown> = {};
  const shared = {
    contact_email: 'rehearsal@example.com',
    display_name: 'Rehearsal',
    defaults: {
      profile: { product_description: 'Recipe videos on salt' },
      responsibilities: {
        fees_collector: 'application' as const,
        losses_collector: 'application' as const,
      },
    },
    configuration: {
      recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
    },
  };
  const include = [
    'configuration.recipient' as const,
    'requirements' as const,
    'defaults' as const,
  ];
  const open: string[] = [];
  const why = (e: unknown) => String((e as Error).message).slice(0, 600);
  try {
    // As `payouts` will make a creator's, with nothing filled in but what we know.
    const bare = await v2.accounts.create({
      ...shared,
      dashboard: 'none',
      identity: {
        country: 'us',
        entity_type: 'individual',
        individual: { email: 'rehearsal@example.com' },
      },
      include,
    });
    open.push(bare.id);
    const session = (components: object) =>
      stripe!.accountSessions.create({ account: bare.id, components }).then(
        (s) => ({
          made: Boolean(s.client_secret),
          onboarding: s.components.account_onboarding?.features,
          payouts: s.components.payouts?.features,
        }),
        why,
      );
    const features = {
      disable_stripe_user_authentication: true,
      external_account_collection: true,
    };
    said.bare = {
      collector: bare.defaults?.responsibilities?.requirements_collector,
      needs: bare.requirements?.entries?.map((e) => e.description),
      onboarding: await session({ account_onboarding: { enabled: true, features } }),
      manage: await session({
        payouts: {
          enabled: true,
          features: {
            ...features,
            edit_payout_schedule: false,
            instant_payouts: false,
            standard_payouts: false,
          },
        },
      }),
      link: await v2.accountLinks
        .create({
          account: bare.id,
          use_case: {
            type: 'account_onboarding',
            account_onboarding: {
              refresh_url: 'https://example.com/back',
              return_url: 'https://example.com/back',
            },
          },
        })
        .then((l) => new URL(l.url).host, why),
    };

    const full = await v2.accounts.create({
      ...shared,
      dashboard: 'none',
      identity: {
        country: 'us',
        entity_type: 'individual',
        individual: {
          given_name: 'Jenny',
          surname: 'Rosen',
          email: 'rehearsal@example.com',
          phone: '+10000000000',
          date_of_birth: { day: 1, month: 1, year: 1901 },
          address: {
            line1: 'address_full_match',
            city: 'San Francisco',
            state: 'CA',
            postal_code: '94111',
            country: 'us',
          },
          id_numbers: [{ type: 'us_ssn', value: '000000000' }],
        },
        attestations: {
          terms_of_service: {
            account: { date: new Date().toISOString(), ip: '8.8.8.8', user_agent: 'rehearsal' },
          },
        },
      },
      include,
    });
    open.push(full.id);
    await stripe.accounts.createExternalAccount(full.id, { external_account: 'btok_us_verified' });
    let now = full;
    const status = () =>
      now.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
    for (let i = 0; i < 20 && status() !== 'active'; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      now = (await v2.accounts.retrieve(full.id, { include })) as typeof full;
    }
    said.verified = {
      transfers: status(),
      left: now.requirements?.entries?.map((e) => e.description),
    };

    const customer = await stripe.customers.create({
      payment_method: 'pm_card_visa',
      invoice_settings: { default_payment_method: 'pm_card_visa' },
    });
    const product = await stripe.products.create({ name: 'Rehearsal' });
    const sub = await stripe.subscriptions.create({
      customer: customer.id,
      items: [
        {
          price_data: {
            currency: 'usd',
            product: product.id,
            unit_amount: 1000,
            recurring: { interval: 'month' },
          },
        },
      ],
      application_fee_percent: 10,
      transfer_data: { destination: full.id },
    });
    const { data: charges } = await stripe.charges.list({
      customer: customer.id,
      expand: ['data.transfer'],
    });
    const c = charges[0];
    said.paid = {
      status: sub.status,
      amount: c?.amount,
      fee: c?.application_fee_amount,
      to: (typeof c?.transfer === 'object' ? c.transfer?.destination : c?.transfer) === full.id,
      balance: (await stripe.balance.retrieve({}, { stripeAccount: full.id })).pending,
    };
    const paused = await stripe.subscriptions.update(sub.id, {
      pause_collection: { behavior: 'void' },
    });
    const on = await stripe.subscriptions.update(sub.id, { pause_collection: '' });
    said.paused = [paused.pause_collection?.behavior, on.pause_collection];
    said.cancelled = (await stripe.subscriptions.cancel(sub.id)).status;
    said.payouts = (
      await stripe.payouts.list({ limit: 1 }, { stripeAccount: full.id })
    ).data.length;
    await stripe.customers.del(customer.id);
    const checkout = await stripe.checkout.sessions.create({
      mode: 'subscription',
      managed_payments: { enabled: false },
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product: product.id,
            unit_amount: 1000,
            recurring: { interval: 'month' },
          },
          quantity: 1,
        },
      ],
      subscription_data: { application_fee_percent: 10, transfer_data: { destination: full.id } },
      success_url: 'https://example.com/back',
    });
    said.checkout = checkout.status;
    await stripe.checkout.sessions.expire(checkout.id);
  } catch (e) {
    said.failed = why(e);
  }
  for (const id of open)
    await v2.accounts
      .close(id, { applied_configurations: ['recipient'] })
      .catch((e) => (said[`left open ${id}`] = (e as Error).message.slice(0, 200)));
  return said;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !(await allowed(req))) return json({ error: 'No' }, 403);
  const action = new URL(req.url).searchParams.get('do');
  try {
    if (action === 'try-payouts') return json(await tryPayouts());
    return json({ error: 'Unknown' }, 400);
  } catch (e) {
    console.error('demo-media', action, (e as Error).message);
    return json({ error: String((e as Error).message).slice(0, 300) }, 502);
  }
});
