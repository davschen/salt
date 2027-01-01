# Every setting, and how it gets onto the real copy

The owner, 2026-12-26: "remember to save all our configurations in a manner that makes it very easy to re-apply them to prod."

**The rule: a setting that isn't in this repo doesn't exist.** Whoever changes one in a website's dashboard brings it here the same day. Secrets are here by name only, never their value.

## Two copies of Salt

| | Test copy (today's) | Real copy (made in January) |
|---|---|---|
| Server | Supabase `ljgnbqcrkiwjvvelshoc` | a new, empty Supabase project |
| Payments | Stripe sandbox | Stripe live |
| Video | Mux environment "Development" | a Mux environment of its own |
| App | Expo Go, channel `preview` | TestFlight and the App Store, channel `store` |
| Website | an address of its own, not found by search | cookwithsalt.com |
| Who's in it | demo creators, the owner's tests | real people only |
| Gets its code from | every push to `feature/**` | only `main`, after the owner's "ship it" |

Why two: today every push goes straight to the only server there is. With people paying, a mistake in a push would reach their money within minutes. And an empty copy that works proves nothing was forgotten here.

## How each kind of setting is put on a copy

| Kind | Where it's kept | How it gets there |
|---|---|---|
| Tables, access rules, daily jobs | `supabase/migrations/` | `supabase db push` in the deploy |
| Sign-in, its emails, sender, storage | `supabase/config.toml`, `supabase/templates/`; who sends them in `supabase/smtp.json` | the deploy. It fails when the server says something else than the repo |
| Sign-in codes | function `code`: six digits, 15 minutes, once; a new one a minute after the last, and it ends the old one. Sent with `RESEND_API_KEY`, 300 an hour from everybody, 60 from one connection | the deploy |
| What guards a code | `private.codes`: 10 wrong guesses and it's over, counted for the address, wherever they come from; after 30 in a day that address gets ten digits (nobody can lock you out). 200 guesses an hour from one connection. Tried for real in `payments.md`, "Six digits by email" | migration `codes` |
| Supabase's own codes | Ten digits, 15 minutes. **It counts guesses for each connection only** (its "Auth rate limits" page), so its own codes can't be short. Only an app from before 2026-12-29 asks for them; 30 emails an hour on the test copy, 300 on the real one | `supabase/config.toml`, `supabase-deploy.yml` |
| Server functions | `supabase/functions/` | the deploy; one that isn't in the repo is removed |
| Stripe: what its API can set | `supabase/functions/_shared/settings.ts` | applied by the server itself, with its own key |
| Stripe: what only its dashboard can set | the list below | by hand once, on live; a new sandbox copies it from there |
| Keys | names below | the owner types them into Supabase or GitHub |
| App | `app.json`, `app.config.js`, `eas.json` | the build |
| Website | `web/worker.js` | put in Cloudflare |
| The website's own files | `web/site`, in the public bucket `site`: the front page's clips, the player, Salt's icon for Stripe | the deploy (`scripts/site-files.mjs`) |

## Stripe, set by us through its API

All of it is in `supabase/functions/_shared/settings.ts` and `checkout.ts`, and the server puts it on itself after every deploy (function `setup`; by hand `select private.set_up();`, then `select * from private.setups order by id desc limit 1;`). It answers with what it changed, and with what's missing that only the dashboard has.

| Setting | Value |
|---|---|
| Events for payments | `checkout.session.completed`, `customer.updated`, `customer.subscription.created` / `.updated` / `.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created` / `.funds_withdrawn` / `.funds_reinstated` / `.closed` |
| Events for creators' accounts (their own address, `connect`) | `payout.failed`, `account.external_account.created` / `.updated` / `.deleted` |
| Webhook address | the copy's own `/functions/v1/stripe-webhook`; `?creators` for the second |
| What proves a message is from Stripe | kept by the server itself in Supabase's Vault. The test copy's first webhook still uses `STRIPE_WEBHOOK_SECRET`, typed by hand |
| API version | the one the pinned `stripe` package uses, on the webhook too (the test copy's first webhook follows the account) |
| Ways to pay | card, Apple Pay, Google Pay, Link. Nothing that pays later or takes days. With Link comes "Bank" (Stripe's Instant Bank Payments): it's confirmed at once like a card, and Stripe has no switch for it alone. No bank means no Link |
| Checkout page | background #F4ECE0, button #1A1613, round corners, the icon, name "Salt" |
| Checkout page stays open | 31 minutes (30 is Stripe's shortest) |
| Checkouts for each person | 10 a day |
| On the fan's card statement | `SALT ` and the creator's name, 22 letters at most; `COOKWITHSALT` if the name has no Latin letters |
| Prices in other currencies (Adaptive Pricing) | off, the price is in dollars |
| Managed payments | off |
| Tax added by Stripe | off, until a tax adviser says where it's due |
| Page to change a card (Stripe's portal) | change the card and see invoices; cancelling stays in Salt |
| Creators: login, fees, losses | no Stripe login; Salt pays fees and carries losses |
| Creators: payouts | monthly, on the 1st |
| Creators: take back what's owed from their bank | on (`debit_negative_balances`, `setPayouts`), as the Terms say since 2026-12-27 |
| Salt's own payouts | weekly, on Mondays, and $100 always stays in Stripe for refunds |

## Stripe, only in its dashboard

By hand once, in the live account. The words to type are in the owner's plan ("Company forms"). A sandbox made with **Copy live account to sandbox** takes these along, except addresses of web pages, automations and Radar rules.

| Where | What |
|---|---|
| Public details | Terms and Privacy addresses, support email, support phone, website. **Without the Terms address checkout refuses to open** |
| Statement | `COOKWITHSALT`, short form `SALT` |
| Billing, retries | Smart Retries, 8 tries in 2 weeks (Stripe's default). If all fail: **cancel the subscription** |
| Billing, emails | On: failed payment, card about to expire, payment needs confirming, trial ending; each with the link to Stripe's page. Off: upcoming renewals (Salt sends its own) and finalized invoices |
| Emails | Receipts on, for payments and refunds |
| Checkout | "Limit customers to one subscription" **off**: it would stop somebody from following two creators |
| Connect | Platform profile answered, responsibility for losses accepted, Salt's name, icon and colors for creators' forms |
| Radar | Block when the card's security code fails |
| Team, notifications | The owner gets an email for every dispute, failed payout and failing webhook |
| The owner's Stripe login | A second step to sign in, with a passkey |

## Keys, by name

In Supabase, one set for each copy:

| Name | What for | The real copy's |
|---|---|---|
| `SALT_COPY` | which copy this is: `test` or `real`. Not secret; the deploy sets it. Without it, or with a Stripe key of the other kind, nobody can subscribe | `real` |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` | payments | live; the secret one limited to what Salt uses (`rk_live_`) |
| `STRIPE_WEBHOOK_SECRET` | proves a message is from Stripe | nobody types it: the server makes the webhook and keeps this itself |
| `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_KEY_PRIVATE` | video | from the real Mux environment |
| `RESEND_API_KEY` | emails | a key of its own, only for sending |
| `TOGETHER_API_KEY`, `ASSEMBLYAI_API_KEY`, `ANTHROPIC_API_KEY` | reading videos | keys of their own, each with a monthly limit |
| `UNSUBSCRIBE_SECRET` | the link in emails that stops them | made new |
| `AI_PROVIDER`, `TOGETHER_MODEL`, `APPLE_TEAM_ID` | settings, not secret | the same |
| `APP_STORE_ID` | not secret, not set yet: Salt's number at the App Store (the digits in its page's address). Setting it turns on, on the web, Safari's banner, the "Open app" banner in other iPhone browsers and "Cook along in Salt" (about a minute). Set it only when the page is live and the app that reads `salt://cookwithsalt.com/<link>` is on it | the same number |
| `REVIEW_EMAIL`, `REVIEW_CODE`, `REVIEW_UNTIL` | Apple's reviewer | only on the copy the reviewed app uses |

In GitHub: `RESEND_SMTP_KEY` (only the real copy needs it: Resend's key for the sign-in emails; the test copy has it already, typed into Supabase), `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` (one for each copy), `EXPO_TOKEN`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`. GitHub's "environments" keep the real copy's apart: only a run from `main` gets them.

**To wake the real copy up:** in GitHub's environment `real` (allow only the branch `main`) the variable `PROJECT_REF` and the two Supabase secrets of the new project; as repository variables, for the app from the store, `REAL_SUPABASE_URL` and `REAL_SUPABASE_KEY` (the publishable one); in Cloudflare, on the Worker, `PAGES` = `https://….supabase.co/functions/v1/page`. Until then a push to `main` deploys no server.

**Does it work from nothing?** On every push that changes the server, `from-nothing` builds an empty copy in Docker from the repo alone, starts every function and lists what a new copy still needs (`ci/from-nothing-log`).

## Already the real one, nothing to move

- The domain cookwithsalt.com, its DNS and email forwarding (Cloudflare).
- Resend: cookwithsalt.com verified (us-east-1), sending on, open and click tracking off.
- DMARC (2026-12-29): a TXT record `_dmarc` with `v=DMARC1; p=none;`, TTL Auto, in Cloudflare. It says who may send as cookwithsalt.com. `none` only watches; to be made stricter (`quarantine`) once everything that sends for us has passed for a few weeks.
- Expo project, Apple app id `com.cookwithsalt.app`.

## What must not move

Demo creators, sample subscriptions, the owner's test recipes, and every Stripe id made in the sandbox: they don't exist in live. That's why the real copy starts empty.
