# The App Store page (draft)

Written by the planner, 2026-12-26. **The owner approves every word before it goes to Apple.** Name and subtitle approved for now (2026-12-26); the description not yet. Once approved it becomes `store.config.json`, so nobody types it into Apple's forms.

| Field | Text |
|---|---|
| Name (30) | Salt: Cook with Creators |
| Subtitle (30) | Recipe videos, step by step |
| Category | Food & Drink |
| Price | Free |
| Where | United States |
| Keywords (100) | baking,recipes,cooking,meal planner,grocery list,cook along,timer,chef,dinner,bread,dessert |
| Website | https://cookwithsalt.com |
| Support | https://cookwithsalt.com/help (not there yet) |
| Privacy policy | https://cookwithsalt.com/privacy (not there yet) |

**Description**

Salt is where you cook along with the people whose recipes you love.

Every recipe is a video, cut into steps. In cook mode, the step you're on plays over and over until you're ready for the next one, with its ingredients and timers right there.

- Follow a recipe one step at a time, hands busy
- Change how many it serves, and the amounts follow
- Run several timers at once
- Plan your week and get one grocery list
- See who cooked it, and add your own photo

Creators set their own price. Free recipes are free. Subscribing to a creator unlocks everything they make.

Do you make recipe videos? Post one you already have. Salt finds the steps, the ingredients and the timers, you check them, and your fans can subscribe.

Terms: https://cookwithsalt.com/terms

## What Salt collects (Apple's privacy form)

All of it linked to the person. **None of it used to track them.** From `docs/legal/privacy.md`; check it against the code before sending.

| Apple's words | What it is | Why |
|---|---|---|
| Contact info: email address, name | Signing in, your name on comments and recipes | App functionality |
| User content: photos or videos, other user content | Recipes, comments, photos of what you made | App functionality |
| Purchases: purchase history | Who you subscribe to | App functionality |
| Identifiers: user ID, device ID | Your account; the phone's address for notifications | App functionality |
| Usage data: product interaction | Likes, saves, cooked recipes, plans | App functionality |
| Contact info: phone number, physical address (creators who set up payouts) | Typed into Stripe's form inside Salt, straight to Stripe. We never get them | App functionality |
| Financial info: payment info (creators who set up payouts) | The same form: their bank account | App functionality |
| Other data: date of birth and ID (creators who set up payouts) | The same form: Stripe checks who they are | App functionality |
| Diagnostics: crash data, other diagnostic data | Error logs | App functionality |

Not collected: location, contacts, health, browsing or search history. A fan's card is typed on Stripe's page in the browser, not in the app.

Checked against the code 2026-12-26 (backend). The three payout rows are new: Apple counts what a part of somebody else's in the app collects, and Stripe's payout form is one. `app.json` says the same as this table.

## Questions Apple asks

- **Encryption:** only the standard kind that phones have (HTTPS). Set in the app's config, so the question never comes up.
- **Age rating:** people can post and comment, and there is reporting, blocking and removal. Now and then alcohol in a recipe. No gambling, violence, medical advice or open web browsing. Nobody under 13.
- **Paying:** creators' subscriptions are bought on Salt's own checkout, US only. How that's worded for Apple is in `docs/stripe-plan.md`; look the rules up again on the day.
- **Rights:** creators promise in the terms that what they post is theirs.
- **For the reviewer:** a sign-in that works without our email, one free recipe, one paid recipe that's unlocked, where to report and block, where to delete the account.
