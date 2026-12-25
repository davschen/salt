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

## Now: guess how many it feeds first, then how much goes in

> **Stop the salad tests (owner, 2026-12-25, 01:29: "stop those tests on the damn salad and only focus on the good stuff").** The planner cancelled the run "all three versions side by side" for that. Out of `amounts.json`: salsa, tomato, caprese, watermelon, eggplant, sweetpotato. No more runs
> with them, and no numbers from them in what you report.
>
> **Test on four everyday dishes instead: two baked in a dish or on a tray, two cooked on the stove** (owner: "we need like 2 baked dishes and 2 relatively common cooking dishes"). Each with the recipe its maker published and how many it serves. Think lasagna, mac and cheese, a casserole or
> baked chicken, and a stir-fry, pasta, chili or curry. Four good ones are enough: don't look for more, and don't split them into halves. The baked tilapia you have can be one of the baked ones. Say on the board which four as soon as you have them, before you run anything.
>
> Places to start, found by the planner and not opened as videos: USDA's Taco-Seasoned Stuffed Peppers, baked (video youtube.com/watch?v=07BU43bKWO8, recipe for 6: theicn.org/cnrb/ages-6-18/age-6-18-6-servings/taco-seasoned-stuffed-peppers-for-ages-6-18); VA's Chicken and Vegetable
> Stir-Fry, 6 minutes (news.va.gov/131636, recipe in VA's 2021 Garden to Table cookbook). If the runner can't get a video from YouTube, look for the same one, or another dish, on Wikimedia Commons or Flickr.

The owner, 2026-12-25: "we could make our ingredient amount guesser a bit smarter: use general cooking knowledge and the dish size in the video to make an educated guess; real-life examples from reputable sources; and the agent needs to guess how many people the dish
serves as first things first." He agreed the words below and asked for **updates as the tests come in**.

What's wrong today: nothing ever guesses Serves (`serves: 4` in `draft-store.ts`; all seven recipes he posted say 4, a whole roast among them), and `INGREDIENTS` in `rules.ts` tells the model that salt is "1 pinch" and a garnish "1 tbsp", however big the dish is.

**The rule, agreed word for word** (a constant of its own in `rules.ts`, used in the split):

> First decide how much food this is: the dish or pan, how big it is next to a hand, how full, and how many people it feeds. A number the cook says or writes wins. Then give every amount for that many people. What you see go in comes first. For the rest, use what a good
> cook knows about this dish and what would fit in it.

**And one more line, agreed by the owner** (01:31; the first run wrote "1 bottle olive oil" and "1 jar honey" all over): it goes with the amounts, in versions 2 and 3.

> Never give the bottle, jar or packet something comes out of. Give how much goes in.

**And how it finds how many it feeds, agreed by the owner** (01:44: yes to counting every batch, and "tell it to pull the portion from a shot of the finished recipe"). It comes right after "how many people it feeds", in versions 2 and 3.

> Take one portion from a shot of the finished dish, at the start or the end of the video. Then count how many of those all the food makes. A pan often shows only one batch: count everything that gets made, not just what's in the pan.

- Why: the chicken said 2 instead of 4 in all ten rounds, because the pan and the plate show two cutlets, and most of its amounts went wrong with it.
- Let the size line say it in that order, so it's thought through before the number: the finished shot (its second, or none), what one portion is there, all the food that's made, then how many it serves. Without a finished shot it goes by the rest.
- Watch out: a finished plate can hold one portion, two, or the whole dish. In the report, say for each dish what it took for a portion.

- It answers with a line of its own before the first step: what it's cooked in, how full, and how many it serves. So the amounts are written after that's decided. Out of `INGREDIENTS` go "salt is "1 pinch", a garnish "1 tbsp"" and the half it replaces; every ingredient still gets an
  amount. `SEEING` may add once what it's cooked in, about how big and how full: the pictures there are bigger.
- Serves goes into the draft, unless the creator has changed it or their pasted recipe gives it. The order for what counts stays: pasted, said, on screen, guessed. No change on screen.

**The yardsticks** (our words; keep where each comes from as a comment):
- A gratin takes about 1 cup of cream or milk per pound of potatoes: 2 lb feeds 4 to 6, 4 lb fills a 3-quart dish and feeds 8 to 10. (America's Test Kitchen, recipes 1236 and 2098)
- An 8-inch square dish holds 2 quarts, a 9 by 13 holds 3. (Simply Recipes, casserole conversion guide)
- Per person: 100 g of dry pasta, or 1/3 cup of raw rice. (Love Food Hate Waste portion guide)
- A roast: 1 tsp of kosher salt per pound. (America's Test Kitchen, article 162)

Suggest more where the test shows it's off again and again, but show them to the planner first: the owner agrees every line.

**The test.** Three versions on the same videos, 5 rounds each: (1) today's; (2) the rule; (3) the rule and the yardsticks. The best ships; if 3 isn't clearly better than 2, ship 2 (fewer words).
- The right answers come only from **a recipe the video's own maker published**, with how many it serves. Not from us: the pastes in `place_cases.ts` are written by hand, so they don't count here. Where to look: The Food Lab's hollandaise (Serious Eats); the USDA demos in
  `silent.json`; USDA's CACFP cooking videos (fna.usda.gov/tn/cacfp/cooking-video, recipes for 6 at theicn.org) and VA Healthy Teaching Kitchen videos, which are in the public domain and have official recipes. None of the owner's videos, and nothing from them in the repo.
- Hide what gives it away: take the numbers out of the voiceover and out of the words on screen before the question. Score only what it had to guess.
- Report each dish apart: with four, one number for all of them says little.
- **Look again in every round** (planner, 2026-12-25, from the first two runs): today's version got 77 close in one and 70 in the other with nothing changed in it, because all five rounds share one look at the pictures. So a difference of 7 or 8 proves nothing yet. And a can of tomatoes is an amount: count it
  as 400 g instead of leaving it out.
- Report, for each version: how many amounts are within 1.5 times the real one, and within 2 times (same units, by weight where it needs converting); Serves within 2 people of the real one; salt apart from the rest; and the worst three misses in words. Then that steps and starts
  didn't get worse (`score_app`), and what it adds to the time until the first step.

**Report as you go:** after each version, put its numbers in `docs/split-video-results.md` ("How much goes in, and for how many") and push, and say it in `now.note` on the board in one line ("Today's version: 41 of 90 amounts close"). Don't wait for all three. The planner
tells the owner.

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
