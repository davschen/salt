# Stripe plan (from Stripe's integration planner, sandbox "Salt sandbox")

Shape: a marketplace. Fans pay salt; salt keeps 10% and Stripe moves the rest to the creator.

- **Creators:** Connect connected accounts (v2 `recipient` configuration, US only), without a Stripe
  dashboard (`dashboard: 'none'`, 2026-12-24): Stripe's own form, embedded in the app, collects what it needs, with no Stripe login. Check the account's transfer
  capability before a creator can publish a paid recipe ("Set up payouts").
- **Charges:** destination charges to the creator's account; salt owns pricing and loss liability,
  so Radar for Platforms on from day one and accept liability in the dashboard before creating accounts.
- **Fee:** 10% via the Platform Pricing Tool (no `application_fee_amount` in code).
- **Fans:** Stripe-hosted Checkout in subscription mode, opened in the browser (no in-app purchase,
  no Stripe SDK in the app). One product per creator, monthly and yearly prices (year = 8 months).
- **Managing:** Stripe customer portal (cancel, update card, invoices).
- **Access:** granted only by our webhook function writing `subscriptions` (sample = false).
  Events: checkout.session.completed, invoice.paid, invoice.payment_failed,
  customer.subscription.updated / deleted. Verify signatures, re-fetch the subscription from Stripe,
  store Stripe ids, dedupe events, never trust event order.
- **Recovery:** Stripe's automatic retries and failed-payment emails.
- **Switch-over:** set `PAYMENTS=stripe` on the `subscribe` function to turn the pretend checkout off.
- **What salt takes on by having no Stripe dashboard** (rehearsed in the sandbox, 2026-12-24):
  - Creators can't log in to Stripe, so salt shows them their payouts and lets them change their bank: Stripe's `ConnectPayouts`
    in the app, with `payoutSession(true)`.
  - salt says when Stripe needs something more: the `push` function looks once a day and sends `payoutNeeds` news, once a month
    at most; `payoutsMissing` has the words, and the same form collects it.
  - Keeping their salt account safe matters more: whoever is in it can change where the money goes. Stripe recommends a second
    check for that. Signing in to salt is by email code; decide before going live whether changing the bank asks for a new one.
  - Losses stay salt's, as they were.
  - 1099s: salt files them, not Stripe. That was so with Express accounts too, because salt pays Stripe's fees. Stripe's tax
    product does the work at $2.99 a form filed with the IRS and $1.49 with a state; e-delivery is free, by post $2.99
    (stripe.com/connect/1099, read 2026-12-24). A 1099-K is due above $20,000 and 200 payments a year; some states ask
    earlier. Ask a tax adviser before going live.
- **Live mode:** only after onboarding, a full subscribe/renew/fail/cancel/refund cycle and payouts
  have run end to end in the sandbox.
