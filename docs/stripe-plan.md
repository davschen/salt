# Stripe plan (from Stripe's integration planner, sandbox "Salt sandbox")

Shape: a marketplace. Fans pay salt; salt keeps 10% and Stripe moves the rest to the creator.

- **Creators:** Connect connected accounts (v2 `recipient` configuration, US only), Express dashboard,
  Stripe's embedded onboarding opened on the web from the app. Check the account's transfer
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
- **Live mode:** only after onboarding, a full subscribe/renew/fail/cancel/refund cycle and payouts
  have run end to end in the sandbox.
