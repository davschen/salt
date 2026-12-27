# Stripe plan (from Stripe's integration planner, sandbox "Salt sandbox")

Shape: a marketplace. Fans pay salt; salt keeps 10% and Stripe moves the rest to the creator.

- **Creators:** Connect connected accounts (v2 `recipient` configuration, US only), without a Stripe
  dashboard (`dashboard: 'none'`, 2026-12-24): Stripe's own form, embedded in the app, collects what it needs, with no Stripe login. Check the account's transfer
  capability before a creator can publish a paid recipe ("Set up payouts").
- **Charges:** destination charges to the creator's account; salt owns pricing and loss liability,
  so Radar for Platforms on from day one and accept liability in the dashboard before creating accounts.
- **Fee:** salt's 10% (0% for founding creators) and what Stripe takes, so creators pay the card fees, as the app and the terms say (2026-12-25). `applicationFee` in `_shared/pricing.ts` works it out for each price: salt's part + 2.9% + 0.7% + 30 cents,
  rounded up to two decimals. $5 a month: 19.6%, so the creator gets $4.02 (founding: 9.6%, $4.52). $1: 43.6%, 56 cents. Used at checkout, and by `fee-reset` when founding ends (by the price each subscriber pays).
  - Seen in the sandbox before the change: of a $10 payment the creator got $9 and Stripe's 59 cents came out of salt's $1. Billing's 0.7% isn't in that payment's fee, so it's taken from Stripe's price list, not seen.
  - **Tried with one sandbox payment (planner, 2026-12-25 10:43),** straight through Stripe and not through salt: $5 a month at 19.6% to Stripe's own test creator. They got $4.02, salt kept 98 cents and paid 45 of it to Stripe (0.7% for Billing isn't in
    that payment). From the app, with a creator who set up payouts there: still to do, before going live. Subscriptions from before keep their old percent; there are none, only samples.
  - A card from abroad costs salt 1.5% more. That stays salt's.
- **Refunds, as it is today:** salt has no refund button; one is made in Stripe's dashboard or API. It comes out of salt's balance, whole. By default the creator keeps their part, salt keeps its fee, and Stripe keeps its fees for the first payment. So on $5 a month salt pays back $5 and has 50 cents of its own left from it:
  $4.50 lost. Getting the creator's part back takes `reverse_transfer`, and giving salt's fee back `refund_application_fee` (docs.stripe.com/connect/destination-charges). Disputes come out of salt's balance too. Creators' accounts don't let Stripe collect a negative balance from their bank (`debit_negative_balances` is off).
- **Payouts, as they are today:** every business day, by Stripe's default, once the money is 2 days old (the owner's sandbox account: `interval: daily`, `delay_days: 2`). Creators can't change it. Each payout costs salt 0.25% + 25 cents, so a creator paid most days costs far more than one paid monthly. Stripe can do weekly or monthly. **Decided 2026-12-26: monthly, on the 1st** (task in `docs/tasks/backend.md`).
- **Fans:** Stripe-hosted Checkout in subscription mode, opened in the browser (no in-app purchase,
  no Stripe SDK in the app). One product per creator, one monthly price. **No yearly plan (owner, 2026-12-26):** a year pays the creator at once, and salt would owe fans the rest if they leave. Look again when creators have stayed a while.
- **Managing:** cancelling is in the app. Changing the card is Stripe's portal, opened by `subscribe` (`card: true`); the server is ready, the app's button is frontend's.
- **Access:** granted only by our webhook function writing `subscriptions` (sample = false).
  Events: checkout.session.completed, invoice.paid, invoice.payment_failed,
  customer.subscription.updated / deleted. Verify signatures, re-fetch the subscription from Stripe,
  store Stripe ids, dedupe events, never trust event order.
- **Reminders (California, 17602; built 2026-12-25, sends nothing yet):** function `renewals`, every morning. Everybody hears once a year. Which creator, the price and
  how often, how to cancel, a link to that page, who to ask. Not by Stripe: its renewal emails are one setting for all subscriptions, so monthly subscribers would get one every month. It only emails with a live Stripe key and `RESEND_API_KEY`,
  from hello@cookwithsalt.com, which is also the address for questions; before that it logs how many are due.
  - **The yes to renewing at checkout** is a tick on Stripe's page (`consent_collection.terms_of_service` with our own words, `renewalConsent`); the answer stays on the session. The law wants proof kept for 3 years, or 1 year after it ends if that's longer.
- **Going live, what's in the way (2026-12-25):**
  - Owner: a live Stripe account (business details, bank, identity), Connect for the live account, a web page with the terms, the live keys in Supabase.
  - Backend: a live webhook; `billing` emptied of sandbox customers, products, prices and accounts (they don't exist in live), and sandbox subscriptions removed. **Changed 2026-12-26: a second, empty copy instead** (`docs/settings.md`).
  - **The stores, decided (owner, 2026-12-25: "copy what we can from Substack"):**
    1. First: iPhone, US only, paying on our own checkout, as the app does now. Apple allows the button there and takes nothing for now (a court is to set what it may charge). Substack shows Apple's in-app purchase beside it and salt doesn't, so App Review may push back: say why in the review notes. "US only" is set in App Store Connect.
       **Read again 2026-12-26 (planner): the risk is bigger than we thought.** Apple's guideline 1.2.1 sends creators' paid content to 3.1.1 (in-app purchase). Patreon writes that Apple wants everything paid in its iPhone app to be buyable with in-app purchase too, also in the US, where the web checkout may stand beside it (support.patreon.com, "iOS in-app purchases FAQ").
       A law firm reads it the same way and expects a rejection without it (fkks.com, "Update Your App"). The way out may be 3.1.3(a), "reader" apps, whose main thing is video or similar: they don't need in-app purchase. The Supreme Court hears Apple v. Epic on January 11, 2027, so the free button may end too. The owner chose (2026-12-26): our own checkout first, submitted early February; the web only if Apple refuses it. See `docs/tasks/backend.md`.
    2. Android, later: the price in the app covers Google's 10% ($5 becomes about $5.60), as Substack recommends to its writers (support.substack.com, "Can my subscribers pay on the Substack Android app?"), so creators and salt keep what they get now. Google has charged it since 2026-10-01, also on our own checkout, and wants the app enrolled.
       Read Google's own pages before building. Until then Android isn't released: it would sell at the web price.
    3. Other countries, later: Apple's in-app purchase, at a higher price that covers Apple's 15 to 30%. Apple pays monthly, so creators wait longer.
- **Recovery:** Stripe's automatic retries and failed-payment emails.
- **Switch-over:** `docs/going-live.md`, step by step, and `docs/settings.md` for every setting. (`PAYMENTS=stripe`, written here before, was never read by any code.)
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
- **Live mode:** only after every row of "Proven first" in `docs/going-live.md` is green. No trial payments with a real card in live: Stripe's terms don't allow it, so the first one is a real fan's.

## Apple's purchase, or only the web (looked up 2026-12-26, nothing built)

The order the owner chose: our own checkout first (early February); if Apple refuses, fans subscribe at cookwithsalt.com and only sign in in the app. Apple's purchase is the last way out, and the slowest.

**1. If Apple refuses: the web only (a "reader" app).** Guideline 3.1.3(a) lets apps whose main thing is video, books or music open what somebody bought elsewhere, without Apple's purchase. For the US, 3.1.1(a) and 3.1.3(a) still allow a button to our own checkout. What 1.2.1 says about creators' paid content is the open question, and Apple decides it case by case.

What's there: the creator's page, their price, Stripe Checkout, renewal consent, the webhook. What's missing, in order:

- *Subscribe* on cookwithsalt.com/maria, for somebody with no account: Checkout first (it asks for the email), then the webhook makes their account with that address and the subscription goes on it. `subscribe` needs a second door without a session, with a limit on tries; `stripe-webhook` has to find or make the person.
- "You're in": get the app, sign in with the same email. And an email that says the same.
- *Your subscriptions* on the web: Stripe's own portal, by a link sent to their address, so that somebody without the app can cancel. California asks for a way to cancel online where they signed up online.
- In the app: a setting that takes away every price and Subscribe button, or leaves one button to the creator's page. On the server, so it can change while Apple looks.
- `private.page_open` true, Terms and Privacy open.

It's a few hours of building and one round of trying by the owner: nothing waits for anybody else. **Worth building before February anyway:** a creator's link in their Instagram profile sells without the app.

**2. Apple's purchase.** A price per creator needs the Advanced Commerce API: one stand-in subscription at Apple, and our server signs the creator's name and price for each purchase.

- Who may: apps with very large catalogs, and creators each sold as one subscription is one of Apple's own examples (X does it). By request, per app, with an answer from people at Apple; developers write in its forum about hearing nothing for weeks. Without it: a handful of fixed prices shared by all creators, and a fan could hold only one of each at a time without tricks.
- Patreon: Apple's purchase for everything, with the web beside it in the US; Apple gave it until November 1, 2026 to move its last creators. Substack: both, side by side, and a higher price with Apple.
- What changes here: `subscribe` gets a second kind beside Stripe's (signed requests, checking Apple's receipts), Apple's server notices beside `stripe-webhook`, one `subscriptions` row that says who bills it, cancelling and refunds at Apple and not in the app, and block and delete-account that can't stop Apple's billing themselves. Not possible in Expo Go.
- Payouts turn round: the money reaches salt from Apple, about a month later, and salt then sends the creator's part (transfers, not destination charges). Two rules for when a creator gets paid, in Earnings and in the Terms.
- The building is a day or so; Apple's yes, and trying it with real test purchases, are weeks. Ask for access as soon as there's a developer account: asking costs nothing.

**What a fan would pay so the creator gets the same** (web $7: the creator $5.75, salt $0.70, Stripe $0.55):

| | Needed | Shown |
|---|---|---|
| Our checkout | $7.00 | $7 |
| Apple at 15% (small business, under $1M a year) | $7.59 | $7.99 |
| Apple at 30% | $9.21 | $9.99 |

**In the review notes.** Our checkout: "Salt is sold in the US storefront only. Subscriptions are bought from the creator on our web checkout, under 3.1.1(a) and 3.1.3(a); no other storefront offers the app." Web only: "Salt is a reader app (3.1.3(a)): people watch video they subscribed to on our website. Nothing is sold in the app." With Apple's: "Every subscription can be bought with In-App Purchase; US customers may also use our web checkout."

**3. Stripe without the $2 a creator.** Yes: "Stripe handles pricing" has no monthly fee and no payout fee for the platform. But then Stripe charges the creator, so the creator has to be the seller (direct charges):

- A fan's card lives at each creator. With several creators they type it again each time, unless Stripe's Link remembers it, and there's no one list of what they pay.
- The creator's name is on the card statement, and refunds and disputes are the creator's. Signing up asks them for more, because they sell instead of only receiving.
- salt's 10% stays the same, as a fee on each payment.

What we'd save, paid monthly: $2 + 25 cents + 0.25% a creator. A creator with 250 fans at $7 costs salt about $5.84 of its $175; salt earns nothing on a creator with fewer than about four paying fans. **Keep what we have:** one card for all creators is worth more than that. Look again if there are many creators with a handful of fans.

Read: developer.apple.com (App Review Guidelines; Advanced Commerce API), revenuecat.com on that API, macworld.com on Patreon's deadline, stripe.com/connect/pricing, support.stripe.com "Monetizing payments with Stripe Connect". Apple v. Epic is before the Supreme Court on January 11, 2027: read the rules again on the day we send it.
