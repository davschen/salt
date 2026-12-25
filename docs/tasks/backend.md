# Backend builder: tasks

Everything without a look: the server, the data layer, and what turns a video into steps and ingredients.
Do them in order, one at a time; finish what you're in the middle of first. How two builders share one
branch is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`. Take a task out
when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/backend` on the owner's board first (`CLAUDE.md`).

**Quality decides.** Speed and cost only break ties (owner, 2026-12-23).

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

Nothing right now.

## Now: amounts that work together

**First a quick look, before anything else on this page** (the owner, 2026-12-25 07:46: "just want some first impressions"):

- Two dishes: the cake, and one crepe or thin pancake video. Two rounds each, today's live version against the new wording. That's 8 answers. The first good free video will do.
- Write the ingredient lists side by side in `docs/split-video-results.md`, in full, with the real recipe's next to them and one line of ratios for each: milk and eggs to flour, fat to flour, sugar
  to flour. No score needed.
- Ship nothing yet: the planner shows the owner, and he picks. The rest below (more dishes, 5 rounds, the food safety video) waits for that.

The owner's worry: Salt's amounts should really make the dish. Crepe batter with the wrong flour and milk is soup, or a biscuit.

- **The wording, agreed with the owner word for word (2026-12-25, 02:18; it replaces the line about batters from 02:11).** It goes at the end of `HOW_MUCH`:
  > Some amounts only work together: in anything that rises, sets, thickens, holds together or soaks up liquid. First settle the ratio of the main ingredients that makes this dish. Then give amounts that keep it. If one goes up, the others go up too. Numbers the cook says or writes stay as they are.
  >
  > Never guess the salt, vinegar or curing salt in canned, fermented or cured food. Leave the amount empty.
- Best guess for where it's settled: the answer comes a step at a time and can't go back, so the `size` line gets one more short field with the ratio, before the first step.
- **Score the ratios, not only each amount.** Three amounts that are each within 1.5x can still turn a crepe into a pancake. By weight, for each dish: milk
  and eggs to flour, fat to flour, sugar to flour, next to the real recipe's. Count a main ingredient that's missing, like the cake's butter, as a miss.
- **The dishes:** the chicken goes out, a crepe or thin pancake video comes in (free to use, with its maker's own recipe; numbers hidden as before). Keep the cake, the tilapia and the curry. No salads.
  Add one that thickens or soaks up liquid, if there's a good one: a cheese sauce, a risotto or a rice dish.
- **And the food safety line, by itself:** one sauerkraut, kimchi or canned pickle video, 5 rounds. The salt and the vinegar come out empty every time, unless the cook says
  or writes the number. Check that an empty amount looks right in the draft, and that nothing fills it in later. Quick pickles for the fridge aren't canned food: they get amounts.
- Today's live version against the new wording, 5 rounds, in one run. It ships if the ratios are better, and Serves, the number of steps and the first step's time aren't worse.
  If it's a wash, don't ship it: write the table in `docs/split-video-results.md` and the planner asks the owner.

## Next, after the quick look: a step starts on the cut, also when somebody talks

The owner (2026-12-25): every start is a split second off the cut, while his finger finds it. Cause: `tighten` leaves a start alone when it's at a sentence (`said`), so with a voiceover it never looks
at the pictures. In his last four recipes with one, all 32 starts are at a sentence, nearly all 0.3 s before it (`private.edits`, `first`), and the milk bread's log says "moved 0 of 10", then "13 cuts to stick to".

- **Agreed with the owner: the voice picks the moment, the cut the frame.** With the sentence starting at `w` and the shot changing at `c`, both exact:
  - `c` up to 1 s before `w`: the step starts at `c`.
  - `c` up to 0.3 s after `w`: at `c` too. The first word may lose its start; that's his choice.
  - Further off, or no cut: 0.3 s before the sentence, as now.
- Decide on the exact cut, not the rough one: that can be half a second off. The finger's cuts (`exactly` in `create/use-cuts.ts`) are exact and cover the whole video already. Best guess: find them once,
  first, and let the starts use them too, so there's one look instead of two.
- Step 1 as well: its first instruction still picks the moment. A step he has changed, watched or previewed stays, as now.
- `tighten.test.ts` has a test that says the opposite ("never moves a start that's at a sentence into it"): it changes with this.
- Measure with `score_exact.ts`: within 0.2 s and 0.5 s of the marked cut, before and after, only the videos with a voiceover. And count how often the last sentence is still being said at the
  new start: with more than 0.3 s of it left, list them for the planner and change nothing about it yet.
- No AI in this, so no split-test needed. Publish when it's better, and say in the log which starts went to a cut and which stayed with the voice.

## Next: card fees come out of salt's 10%, and creators are told otherwise

Found 2026-12-25 (planner), before going live, sandbox only. The app, the terms and the product brief say creators keep 90% **minus card fees**. The code doesn't take them: `subscribe` sets
`application_fee_percent: 10` on a destination charge, and Stripe takes its fees for those from the platform (docs.stripe.com/connect/destination-charges). On $5 a month the creator gets $4.50, and
of salt's 50 cents about 48 go to Stripe (2.9% + 30 cents, and 0.7% for Billing). A founding creator at 0% costs salt those 48 cents every month.

- First check it on a paid sandbox subscription: the fee and the net in its balance transaction.
- Fix, best guess: the percent covers the card fees too, worked out for each price, because 30 cents weighs more on a small one: salt's part + 2.9 + 0.7 + 30 cents as a percent of the price, rounded
  up to two decimals. $5 a month at 10% is 19.6; a founding creator's is 9.6. A year's price gets its own. In one function in `_shared/pricing.ts`, with tests, and used everywhere a fee is
  set: checkout, `fee-reset`, a changed price.
- Earnings shows what the creator really gets, after both. If something there needs a new look, say so in frontend's file.
- Refunds: who gives back the fee, and what the creator's balance does then. Write down what happens today, change nothing.
- Not part of this: $2 a month for each creator who's paid out, and 0.25% + 25 cents a payout. Those stay salt's. Write in `docs/stripe-plan.md` how often payouts go out today; the planner asks the owner about once a month.

## Before going live: reminders before a subscription renews

California's rules for subscriptions (Business and Professions Code 17602; the terms promise the emails since 2026-12-25). Sandbox only, after the card fees.

- Once a year, every subscriber gets an email: which creator, what it costs and how often, and how to cancel. Yearly ones get it 15 to 45 days before they renew.
- Look first at what Stripe sends by itself (its renewal reminders and their timing); build only what it can't do.
- At checkout they say yes to renewing by itself, not only to paying: see what Stripe's page can ask (`consent_collection`, or words above the button). Bring the owner a screenshot before it goes in.

## Then: what's left of the creator tools

The owner's list (doc "Creator gaps", 2026-12-20); frontend's file has what each one looks like. All of its "now" is built. Your half, in this order (sharing a clip is dropped: the owner, 2026-12-24; look again once salt has a website to link to):

1. **Patreon, waits for the owner** (a Patreon developer account): "Already a member on Patreon? Connect Patreon" gives a creator's paying Patreon members their recipes here, as the Substack list does now (`linked_memberships` has room for
   it). Prepare nothing yet.
2. Only when creators ask: recommendations between creators, gifts, and web pages that search engines find.

## 4. Learn from the owner's edits

- What they change is in `private.edits` (SQL, server only): `what` holds `first` (Salt's version; null for drafts from before), `now`, `did`
  (merges, splits, moves, undos), `heard`, `looked`, `raw`, `duration`. Drafts are sent when closed, and once the app opens.
- One thing to look at already: 8 steps in 32 seconds, and the owner merged two. Taking out the limits on short videos may have
  tipped it towards too many steps. But the owner also published a 59-second silent video with all 12 of Salt's steps kept, so
  many short steps aren't wrong in themselves.
- **The owner's version is right about what the steps are, not about the exact moment** (owner, 2026-12-23: "I'm approximating as
  best as I can", Salt can see the frame a cut starts on). Learn from which steps they join, split, add, drop or reword, from
  ingredients and amounts, and from a start moved to a different shot or sentence. Before comparing starts, move theirs to the
  nearest cut or sentence start; if that's where Salt had it, it isn't a mistake. Never fit to differences under about a second.
- After a handful, show them what Salt got wrong most, in a few lines, and suggest rules for it.
- **Nothing from these videos goes in the repo:** it's public, and they're other people's Reels. No pictures, transcripts, words
  or answers. They go when the recipe is deleted.
- Report talking and silent videos separately. Don't fit the rules to a few videos.

## 5. Faster, where quality holds

- Reading the pictures is quick now (1 second for a minute of video, 4 for two, on the owner's phone, with the video playing). A
  recipe takes 8 to 12 seconds; what's left is looking (3 to 5) and writing the first step (2 to 4). Lost connections, which made two
  of the last twenty take 31 and 46 seconds, are asked again after 6 to 12 since 2026-12-24: check `client_logs` (area `split`, "trying again").
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
