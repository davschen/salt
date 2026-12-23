# Backend builder: tasks

Everything without a look: the server, the data layer, and what turns a video into steps and ingredients.
Do them in order, one at a time; finish what you're in the middle of first. How two builders share one
branch is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`. Take a task out
when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/backend` on the owner's board first (`CLAUDE.md`).

**Quality decides.** Speed and cost only break ties (owner, 2026-12-23).

**The frontend is waiting (2026-12-23), on two things.** The owner approved reporting and blocking today, so please
do the first step of each early, before your longer tasks: only the types and the sample version in `src/data`.
The database can follow.

1. **Reporting and blocking.** What the approved mock (`prototypes/safety/`) needs. Names are a suggestion:
   - `useSendReport()`: `{ kind: 'recipe' | 'comment' | 'person', id, reason, note }`. The person reported is never
     told who did it.
   - On `useMe`: `blocked: { id, name }[]`, `block({ id, name })`, `unblock(id)`. Once blocked, neither sees the other's
     recipes, comments or page, in any list, enforced by the database. They aren't told.
   - **Blocking a creator you pay cancels the subscription** (owner, 2026-12-23): never charged again, no refund.
     It has to work from the server, so a block never leaves someone paying. Unblocking doesn't bring it back.
   - On `useMe`: `owner: boolean`, true only for the owner's account, decided by the database and not by the app.
   - `useReports()`, owner only: one entry for each reported thing, newest first: `kind`, `id`, `title` (the comment's
     words, or the person's name), `by: { id, name }`, `recipeId` to open it, `poster`, `at`, and
     `reports: { reason, by, note, at }[]`.
   - `useSettleReport()`, owner only: `{ kind, id, action: 'keep' | 'takeDown' | 'undo' }`. Taking down hides it from everyone
     but its creator, who sees that salt took it down and the reason. For a person it suspends the account:
     everything they posted is hidden and they can't post. Nothing is deleted, so all of it can be undone.
2. **Pages of recipes** for Home, a creator's page and search (Task 8).

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

None right now.

## Next, before the rest: put pasted ingredients in the right steps

The owner, 2026-12-23: pasting reads the recipe cleanly, but spreads the ingredients over the steps "in a
minimally intelligent way". Finish what you're in the middle of, then do this.

**What's wrong.** With "Just the ingredients", or a paste with no steps in it, no model decides where things
go: `withAmounts` in `create/paste.ts` matches any shared word of three letters, first step first. So coconut
milk lands with the coconut oil, curry powder with the curry leaves, chili sauce with the soy sauce, and
"onion" doesn't match "onions". When the recipe has its own steps, `read-recipe` puts each ingredient once, on
the first step that uses it, so butter used twice is missing the second time.

**What it should do.** Let the model decide, seeing everything at once: the pasted text as written, the steps
(words, and what Salt saw go in), and the voiceover. One call, for both ways of pasting.

- Go by what each step does with it, not by shared words.
- Use the recipe's own headings ("For the sauce"), its order, and hints like "divided", "plus more for
  serving", "half the butter" and "the remaining cheese".
- **Used in more than one step:** divide the recipe's amount between them (owner, 2026-12-23). Go by the best
  source there is: what the recipe says, then what the cook says, then what the video shows.
  - From the video, use the amounts Salt already estimated for each step as shares of the recipe's total. It saw
    about 2 tbsp of butter go in early and 1 later, and the recipe says 6: that's 4 and 2.
  - Round to amounts a cook would measure, still adding up to the recipe's total.
  - Shares from the video are guesses: mark them ("About 4 tbsp"), so they're among the ones to check.
  - Only when nothing shows how much goes in later: the full amount on the first step, and the later one lists it
    with no amount.
- "Combine the marinade ingredients" gets every one of them, by name.
- The total is always the recipe's own. Only the shares may be worked out.
- Oil for the pan, salt to taste and garnishes go where they're used, not all on the first step.

**Checked in code, not trusted:** every pasted ingredient is on a step or left over, none is made up, and
divided amounts add up to the recipe's. Only what truly fits nowhere asks "Which step uses these?". Steps the
creator changed stay as they are, and nothing on screen moves twice. If the call fails, keep what was there and
say so; don't fall back to matching words.

**Score it,** before and after: the share of ingredients on the right step, for a list with no steps and for a
full recipe. Use the test videos plus recipes with sections, butter divided in words, butter divided only on screen, a marinade, two kinds of sugar or
pepper, and an ingredient used three times. Show the owner the two numbers.

## 2. One rules file

The rules are spread over three prompts today (the split, the second look at the number of steps, and
`read-recipe`), and some are repeated. Put them in one plain-English file that the owner can read and
change, and build every prompt from it. The model can't open files, so the text is sent each time.

- **Move first, change second.** Moving the rules mustn't change the scores. Then add the rules below.
- **Add no other rules without asking the owner.** Suggest them, with an example from a real video.
- The owner finds new steps after the intro are already found well. Leave those rules as they are.

### The rules agreed with the owner (2026-12-23)

**The words come first.** When the cook is telling you how to make this dish, their words decide what
each step is, what goes in, how much, and where it starts. Use the pictures to confirm it's happening,
and for anything they don't say. If the words don't match what's on screen, go by the pictures and mark
the step to check.

- Talking isn't always instructing. A story, a greeting, praise for the dish, or how other people make it
  is not an instruction for this dish. (The hollandaise video describes the traditional method for ten
  seconds, a minute before its own recipe starts.)
- Cooks don't say everything ("stir until thick", "stack it"). Those steps come from the pictures.
- If the transcript is nonsense, treat the video as silent.

**The start of the first instruction is the start of step 1.** "Hey guys, today I'm making smash burgers.
Start by toasting your buns": step 1 starts at "Start by". This beats every other sign. In a silent video
it's the first shot of real cooking.

- "Preheat your oven" is an instruction. "You'll need two eggs" is not: listing ingredients is the intro.
- **Every later step too:** if its instruction starts just before its shot, the step starts with the
  sentence, so a loop never opens in the middle of one.
- The code has to obey this as well. `place` in `split-stream.ts` moves a start to a hard cut within 0.8
  seconds, and `tighten.ts` moves it again. Neither may cut into the sentence that starts a step.

**Amounts come from the best source there is,** in this order: the pasted recipe, what's said, text on
screen, then an estimate from the pictures. An estimate goes by how much is visible in the video, not by a
standard 4 people, and stays a guess ("About 2 tbsp") until the creator checks it.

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

- **Task 2 comes first,** so they're split with the new rules.
- Give each the same treatment as a video picked on the phone and skipped past "Got the recipe written
  down?": the same small pictures, `hear`, the split, the second look, then the exact cuts.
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
  cheese. Re-mark biscuit, pasta, hollandaise and ugandan by the rules above, or leave them out of the
  scores for talking videos.
- Report talking and silent videos separately from now on.
- **Don't fit the rules to these eight.** Keep the owner's own recipe videos for a final check.

## 5. Faster, where quality holds

- Reading the pictures took 7 of the 12 seconds on the owner's iPhone. You've started on this ("Read the
  video's stored pictures first"): check it on the owner's phone (`client_logs`, area `split`), because an
  earlier quick way was taken out while a crash was being found. Also measure whether the video playing
  meanwhile slows it.
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
- Compare over at least 5 rounds. Runs differ by a few points, and luck shouldn't pick.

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

## 8. What the next screens need

- **Reporting and blocking:** reports of a recipe, comment or person with a reason; blocking someone hides
  each of you from the other everywhere, enforced by the database; a way for the owner only to see reports
  and take a post down.
- **Home past 60 recipes:** pages of recipes for Home, a creator's page and search.
