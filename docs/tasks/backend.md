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

- **Every ingredient gets an amount when nothing was pasted** (owner, 2026-12-23, after trying a 63-second talking video:
  amounts were missing). If it isn't said or on screen, guess it from the pictures and keep it marked as a guess. Do this
  before the eight videos. They tried it just before the two transcripts went in, but the rule there is the same. Likely
  causes, not proven:
  - Today's rewrite of `INGREDIENTS` in `rules.ts` went from "how much you see and what this dish usually takes" to how much
    you see, "and **not**" what the dish takes. When it can't judge from small pictures, it now has nothing to go on and
    says null. Make it: judge by the pictures first (the pan, the bowl, a hand); if they don't show it, what's usual for the
    amount of food you see. Never blank.
  - The way out at the end ("null for what nobody measures: salt and pepper, a garnish…") is wide. Only water for boiling
    and oil for deep-frying may stay blank. Salt is "1 pinch", a garnish "1 tbsp".
  - `ingredient()` in `read-recipe.ts` takes `qty` only as a number, so "1/2" or "0.5" in quotes becomes no amount. Read those too.
  Also log how many ingredients came without an amount (`client_logs`, area `split`), so we can see it next time.
- **(From the frontend) `Media.hue`** isn't used by any screen any more; drop it when convenient.

## 3. Eight new demo videos, split by the agent and left alone

They replace the old demos. The owner approved all eight. Each is CC BY 3.0 on Wikimedia Commons:

| Recipe | Credit | File on Commons |
|---|---|---|
| Grilled cheese | The Food Shop | `The Best Way Of Making The Ultimate Grilled Cheese Sandwich.webm` |
| Spicy pork noodles | Husband Cookbook | `Lao Gan Ma THE BEST - Spicy Pork Noodle Warms Your Winter - 上海辣肉面.webm` |
| 1-minute hollandaise | Serious Eats | `The Food Lab - How To Make 1-Minute Hollandaise.webm` |
| Eggplant curry | Shaai Sattar | `Maldivian Healthy Eggplant Curry - Maldives Recipes.webm` |
| Mango curry | Shaai Sattar | `Maldivian Mango Curry Recipe - Traditional Food of the Maldives.webm` |
| Beef kebabs | Ayleen's Food Hub | `How To Make Perfect Kenyan Beef Kebabs-- Beef Kebab Recipe- Restaurant Style Kenyan Kebab.webm` |
| Pork jowl | Chef Epic | `More DELICIOUS than BACON - How to cook PORK JOWL.webm` |
| Squashed potatoes and egg | Washington Square News | `Pan-fried Squashed Potatoes with Sunny Side Up Egg.webm` |

- Give each the same treatment as a video picked on the phone and skipped past "Got the recipe written
  down?": the same small pictures, `hear`, the split, then the exact cuts.
- **Don't correct anything by hand,** the title, words and amounts included. The point is for the owner to
  see and edit what Salt really makes.
- Post them on the **owner's own account** (David Chen), all free, with the `credit` filled in
  ("Video: Serious Eats, CC BY 3.0") and guessed amounts still marked as guesses. Email nobody.
  The player shows the credit under the creator. End it with the video's short Commons address
  (`https://commons.wikimedia.org/?curid=<page id>`) and the words become a link to it; the address isn't shown.
- **Keep Salt's first version** of each in the repo (`scripts/split/firsts/`), to compare with later.
- **Remove the old demos:** the recipes, their creators and their Mux videos. Keep one, the paid
  **Crispy fried chicken cutlet** (Maria's kitchen), so the owner can still check the paywall. Post the new
  ones first, unless the Mux plan has no room for both. Leave `src/data/sample.ts` alone (tests use it),
  but make sure seeding again doesn't bring the old ones back.
- Tell the owner when they're in the app, with anything that failed.
- They're still demos: "Blocker: remove demo content" in `docs/mvp-progress.md` covers them. They aren't
  marked `demo`, so list their ids there.

## 4. Learn from the owner's edits

- The owner fixes these eight in the app (the frontend builder is making posted recipes editable). When they say
  they're done, compare each with Salt's first version: starts, number of steps, words, ingredients, amounts.
- **The owner's version is the right answer.** Add the eight to the test videos with it.
- Show the owner what Salt got wrong most, in a few lines, and suggest rules for it.
- The older answers were marked by eye from pictures only, so they're wrong wherever the cook talks. In
  the biscuit video the sauce is XO sauce with prosciutto and dried scallops, not chorizo jam and pimento
  cheese. (Biscuit, pasta and hollandaise are re-marked, ugandan is left out, 2026-12-23.)
- Report talking and silent videos separately from now on.
- **Don't fit the rules to these eight.** Keep the owner's own recipe videos for a final check.

## 5. Faster, where quality holds

- Reading the pictures took 7 of the 12 seconds on the owner's iPhone. You've started on this ("Read the
  video's stored pictures first"): check it on the owner's phone (`client_logs`, area `split`), because an
  earlier quick way was taken out while a crash was being found. Also measure whether the video playing
  meanwhile slows it.
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).

## 6. Limits on use

Nothing limits how often one account can call the AI or upload, so one person could run up the bill.

- Limit `split-video`, `hear`, `read-recipe`, `rework`, `timing` and video uploads per account per day,
  far above what a real creator would do. Suggest numbers, with what the worst case would cost.
- Someone who hits a limit gets a plain sentence and keeps their work.

## 7. Paid recipes stay locked, checked every time

- Nothing checks this automatically: the step 1 gap was found by reading the code. Add a check that runs on
  every change to the backend and fails loudly.
- As a signed-out viewer, a fan without a subscription, a subscriber, someone whose subscription ended and
  the creator: who can read the steps, ingredients and amounts, and who gets the full video, with and
  without an intro. Search and stills too.
