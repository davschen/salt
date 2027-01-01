# Splitter test results

**The app's own version** (`supabase/functions/_shared/split-video.ts`, 2026-12-22): sends frames one
by one instead of in grids (a server function hasn't the time to draw them), reviews the number of
steps, then checks against the voiceover (Whisper here, Mux captions in the app). Same 15 videos.

| | Cuts within 2 s | Step count within one |
|---|---|---|
| With the recipe | 64/69, 93% (1 round) | always (it's told how many) |
| No recipe, first answer | 112/138, 81% (2 rounds) | 20/30 |
| No recipe, after the review | 105/138, 76% | 24/30 |
| No recipe, after the voiceover | 102/138, 74% | 26/30 |

One picture a second instead of two, same day (2 rounds, against two a second in the same run): with the
recipe 125/138 and 124/138; without 106/138 and 110/138 cuts, count within one 26/30 and 27/30. So the app
sends one a second.

Joining steps costs some right cuts and gets the number of steps closer, as the owner asked. The
90-second talking intro of the hollandaise video ends in the right place because of the voiceover.
Runs differ by a few points, and the prompts were adjusted on these same videos, so expect a little
worse on new ones.

**Run it again** (before changing the prompts, or the model in `_shared/ai.ts`): put `score_app.py` in
`scripts/split/run` and push to the `split-test` branch; results land on `ci/split-test`.
`read_recipe.ts` tries the recipe reader on awkward texts the same way.

## The salt in food that keeps (2026-12-25), what the app does now

In canned, fermented or cured food the salt, vinegar and curing salt are never guessed (the owner). **No free video of it turned up, so this is tried on eight written-out ones** (`score_safe.ts` on the branch `split-test`: what's said and shown, over plain gray pictures), three rounds each, and on the real cake and crepe. Not seen on a real video yet.

| | Live before | The agreed sentence only | With the check in code |
|---|---|---|---|
| Sauerkraut, kimchi (silent), canned pickles, gravlax, bacon: left empty | 0 of 15 | 1 of 15 | **15 of 15** |
| Sauerkraut, "four teaspoons of salt" said: stays | 3 of 3 | 3 of 3 | 3 of 3 |
| Pickled onions for tonight, tomato soup: still guessed | 6 of 6 | 6 of 6 | 6 of 6 |

- The sentence alone lost to "every ingredient gets an amount, salt too", so that has an exception now, the `size` line names what makes the food safe (`keeps`), and `split-stream.ts` empties those amounts unless the number is really said, written on screen or pasted, right beside its unit or the food's name (`gives`). When in doubt it's empty.
- Everything else in them is still guessed, the water of a brine and the sugar of a cure too.
- The cake's salt is still 0.5 tsp. The crepe's list had no salt in either round, as in most rounds before.

## Amounts that work together: first impressions (2026-12-25), dropped

Today's live version ("live", with the butter fix) against the new wording ("new"), two rounds each, numbers hidden. The new one also settles a ratio in the `size` line first. **Not better in this look:** the cake is about
the same, the crepe batter comes out thinner than its maker's. The owner saw both lists: today's version makes both dishes too, so the ratio words and the `ratio` field were dropped.

**Crepe** (Wikimedia Commons, `Crepes.webmhd.webm`, 75 s, no talking). The real recipe is the maker's own card at the start of the video; Serves isn't on it.

| Real | Live 1 | Live 2 | New 1 | New 2 |
|---|---|---|---|---|
| 1 cup flour, 1 cup milk, 1 egg, salt | Serves 1: 1 egg, 0.5 cup milk, 0.5 cup flour, 1 pinch salt, 2 tbsp chocolate-hazelnut spread, 1 banana | Serves 1: 1 egg, 0.5 cup milk, 0.5 cup flour, 2 tbsp chocolate spread, 1 banana | Serves 1: 1 egg, 150 ml milk, 60 g flour, 1 pinch salt, 2 tbsp chocolate-hazelnut spread, 1 banana | Serves 1: 1 egg, 0.75 cup milk, 0.5 cup flour, 2 tbsp chocolate spread, 1 banana |

| By weight, to 1 of flour | Real | Live 1 | Live 2 | New 1 | New 2 |
|---|---|---|---|---|---|
| Milk | 1.9 | 1.9 | 1.9 | 2.5 | 2.9 |
| Egg | 0.4 | 0.8 | 0.8 | 0.8 | 0.8 |
| Milk and egg | 2.3 | 2.7 | 2.7 | 3.3 | 3.7 |

No fat or sugar in the batter, in the real one or in any answer. All four give half the flour with the whole egg. All four say it feeds 1: the video shows one crepe being cooked, where the bowl holds more.

**Berry cake** (the America's Test Kitchen recipe it makes, as on the video's own cards).

| Real | Live 1 | Live 2 | New 1 | New 2 |
|---|---|---|---|---|
| 8 tbsp butter, 3/4 cup sugar, 2 eggs + 1 white, 1 tsp vanilla, 1 1/2 cups flour, 1 1/2 tsp baking powder, 1/2 tsp salt, 1/3 cup milk, 2 cups berries, 2 tbsp sugar on top; 1 cup cream, 1 tsp lemon zest, 1 tsp juice, 1 1/2 tbsp sugar. Serves 8 | Serves 8: 1 tbsp butter, 8 tbsp unsalted butter, 1 cup sugar, 2 whole eggs, 1 egg white, 1 tsp vanilla extract, 1.5 cup flour, 1 tsp baking powder, 0.5 tsp salt, 0.5 cup whole milk, 1 cup blueberries, 1 cup raspberries, 1 tbsp sugar, 1 cup heavy whipping cream, 1 tsp lemon zest, 1 tbsp lemon juice, 2 tbsp sugar, 1 raspberry, 2 blueberries | Serves 8: 1 tbsp unsalted butter, 8 tbsp unsalted butter, 1 cup sugar, 2 eggs, 1 tsp vanilla extract, 1.5 cup flour, 1.5 tsp baking powder, 0.5 tsp salt, 0.5 cup whole milk, 1 cup mixed berries, 1 tbsp sugar, 1 cup heavy whipping cream, 1 tsp lemon zest, 1 tbsp lemon juice, 2 tbsp sugar, 1 raspberry, 2 blueberries | Serves 8: 1 tbsp butter, 8 tbsp unsalted butter, 1 cup sugar, 2 whole eggs, 1 egg white, 1 tsp vanilla extract, 2 cup flour, 2 tsp baking powder, 0.5 tsp salt, 0.5 cup whole milk, 1 cup blueberries, 1 cup mixed berries, 1 tbsp sugar, 1 cup heavy whipping cream, 1 tbsp lemon zest and juice, 2 tbsp sugar, 1 raspberry | Serves 8: 1 tbsp butter, 8 tbsp unsalted butter, 1 cup sugar, 2 eggs, 1 tsp vanilla extract, 1.5 cup flour, 1.5 tsp baking powder, 0.5 tsp salt, 0.5 cup whole milk, 0.5 cup blueberries, 0.5 cup raspberries, 1 tbsp sugar, 1 cup heavy whipping cream, 1 tsp lemon zest, 1 tbsp lemon juice, 2 tbsp sugar, 1 raspberry |

| By weight, to 1 of flour (batter only) | Real | Live 1 | Live 2 | New 1 | New 2 |
|---|---|---|---|---|---|
| Milk and eggs | 0.99 | 1.17 | 1.03 | 0.88 | 1.03 |
| Butter | 0.53 | 0.53 | 0.53 | 0.40 | 0.53 |
| Sugar | 0.70 | 0.94 | 0.94 | 0.70 | 0.94 |

- What it settled: crepe flour:milk:egg 1:1.5:0.5 and 60:150:50 by weight; cake butter:sugar:flour:egg 1:1:2:1, and flour:butter:sugar:egg:milk 1:0.5:0.75:0.75:0.5. It doesn't always keep to it: the first crepe says 1.5 of milk and gives 2.5.
- The first step came at 2.2 and 2.0 seconds live, 2.1 and 2.4 with the new wording (cake and crepe).
- A run before this one doesn't count for the crepe: the ratio could be left empty and was, all four times, and the crepe's card still showed a "C" for cups. In it the live version gave 1 egg, 1 cup of milk and 1 cup of flour both times.

## How much goes in, and for how many (2026-12-25), what the app does now

Four dishes, 5 rounds each, numbers hidden from what's said and shown on screen, so everything had to be guessed. Every round looks at the
pictures again; the versions share a round's look. (1) today's rules, (2) the owner's rule (`HOW_MUCH` in `_shared/rules.ts`: first how much
food, one portion from the finished dish, every batch, never the bottle), (3) the rule and four yardsticks. **The rule ships.** It guesses
Serves well; it doesn't make the amounts themselves better, and the yardsticks don't either.

| | Real | Serves: today | rule | yardsticks | Amounts within 1.5x / 2x: today | rule | yardsticks |
|---|---|---|---|---|---|---|---|
| Baked tilapia (oven) | 6 | 4 | 6 | 6 | 9 / 14 of 20 | 10 / 15 of 20 | 10 / 15 of 20 |
| Berry cake (oven) | 8 | 4 | 8 | 8 | 34 / 43 of 45 | 30 / 40 of 45 | 30 / 40 of 45 |
| Chicken Milanese (pan) | 4 | 4 | 2 | 2 | 13 / 32 of 40 | 5 / 30 of 40 | 5 / 28 of 40 |
| Keema curry (microwave) | 2 | 4 | 1, 2, 2, 1, 2 | 1, 2, 2, 2, 2 | 12 / 37 of 47 | 17 / 39 of 46 | 15 / 39 of 48 |

- "Today" never guesses Serves: it always says 4. Where one number stands, all 5 rounds said it.
- What it took for a portion: one breaded fillet of six; one wedge of the cake, "about 8"; one breaded cutlet, "two cutlets" in all; one bowl of curry, sometimes "one bowl" in all and sometimes "about two bowls".
- **The portion words didn't fix the chicken** (2, not 4, in all 30 rounds with a rule, before and after): it only ever sees two cutlets. Its amounts go down with it. Before those words the curry was 2 every time. They stay because the owner asked for them and nothing here got clearly worse.
- Salt, apart: right in the cake (0.5 tsp), "1 pinch" for 1/4 tsp in the chicken, the same in all three versions.
- Worst misses with the rule: 1/4 cup of mayonnaise for 4 tsp (tilapia), 1 tbsp of Worcestershire sauce for 1 tsp (curry), 2 tbsp of basil for 1/2 cup (chicken).
- "Never give the bottle" didn't stop "1 can canned tomato" (400 g; really half a can).
- Two runs before, without the portion words: 69 and 62 of about 150 within 1.5x for the rule, 77 and 70 for today's (62 and 68 now). In every run today's came out 6 to 8 ahead, most of it from the chicken.
- Steps and starts (`score_app.py`, 14 videos, 2 rounds, with and without a recipe, today's against the rule): cuts 229 and 225 of 256. **The number of steps is within one a little less often: 46 and 42 of 56** (exact 30 and 23); the run before the portion words said 47 and 43 (exact 29 and 27). Small, maybe chance, but the
  same way twice: look at it with the number of steps. The first step comes 0 to 0.6 seconds later, by the middle of each group.
- Limits: four videos are few. The cake's right answer is the America's Test Kitchen recipe the video makes, not the video maker's own page. How many the chicken serves comes from Betty Crocker's recipe, which its own is nearly word for word. The curry is cooked in a microwave: beyond the chicken no
  stovetop dish with its maker's recipe turned up on Wikimedia Commons.
- To run it again: `amounts.json` and `score_amounts.*` are on the branch `split-test` (`scripts/split/run` says which script runs).

## Claude Haiku 5.5 (2026-12-23)

One question with everything in it, answered a line at a time (`_shared/split-stream.ts`). 15 videos, 2
rounds. "Plan": the first line of the answer says where every step starts, before any words.
Ingredients: how many of the 254 that go in were named, and names that match nothing.

| | Cuts within 2 s | Count within one (exact) | Ingredients, wrong | Seconds, to first step |
|---|---|---|---|---|
| **With a recipe** | | | | |
| DeepSeek, as the app does it | 124/138, 90% | given | 203, 1 | 4.4, 4.4 |
| Haiku, plan | 114/138, 83% | given | 218, 6 | 2.8, 2.0 |
| Haiku, no plan | 104/138, 75% | given | 209, 3 | 1.6, 0.8 |
| Haiku, plan, thinking first (older prompt) | 127/138, 92% | given | 225, 5 | 10.9, 10.1 |
| Haiku, the several passes | 70/138, 51% | given | 219, 9 | 5.0, 5.0 |
| **Without** | | | | |
| DeepSeek, as the app does it | 107/138, 78% | 24/30 (13) | 212, 9 | 7.1, 7.1 |
| Haiku, plan, 320 px pictures | 101/138, 73% | 24/30 (6) | 216, 18 | 3.6, 2.1 |
| Haiku, plan | 94/138, 68% | 21/30 (5) | 213, 8 | 3.4, 2.1 |
| Haiku, no plan | 98/138, 71% | 20/30 (5) | 211, 6 | 2.8, 1.1 |
| Haiku, plan, thinking first (older prompt) | 89/138, 64% | 24/30 (9) | 215, 9 | 12.1, 11.0 |
| Haiku, the several passes | 98/138, 71% | 24/30 (10) | 187, 20 | 6.0, 6.0 |

The bar was within 3 points of DeepSeek on cuts and no worse on the count. Only thinking with a recipe
got there, and it takes 11 seconds. Putting the voiceover's sentences between the pictures they're said
over didn't help (83% and 64%).

## DeepSeek a line at a time (2026-12-23), what the app does now

15 videos, 5 rounds each, so a point here is worth more than in the tables above. "Now" is what the app
did before (3 rounds of the short ones).

| | Cuts within 2 s | Count within one (exact) | Ingredients found, wrong | Seconds to the end |
|---|---|---|---|---|
| With a recipe, before | 90% | given | 80%, 1 a round | 4.4 |
| **With a recipe, by line** | 315/345, 91% | given | 544/635, 18 in all | 3.0 (first step 1.5) |
| Without, before | 78% | 80% (43%) | 83%, 5 a round | 7.1 |
| Without, by line, no second look | 278/345, 81% | 62/75 (16) | 530/635, 9 in all | 4.6 |
| Without, second look | 253/345, 73% | 70/75 (35) | 534/635, 16 in all | 6.0 |
| Without, second look told "sometimes too many" | 250/345, 72% | 67/75 (29) | 529/635, 16 in all | 6.5 |
| **Without, says what happens first, second look** | 262/345, 76% | 65/75 (29) | 523/635, 21 in all | 8.0 |

The second look gets the count right about twice as often and loses a few real cuts, mostly steps under
4 seconds. The last one is what's used: as good as before within the noise, and the wait is hidden behind
"Got the recipe written down?". Still open (Task 7): the count without losing those cuts.

## On the cut, also with a voice (2026-12-25), what the app does after the split

The voice picks the moment, the cut the frame (the owner): with a cut up to 1 s before the sentence or 0.3 s after its start, the step starts on the cut; otherwise 0.3 s before the sentence, as before. The cuts are found
once, exactly (`exactly` in `_shared/tighten.ts`), for the starts and for the bar you drag. No AI. `score_exact.ts`, on 224 answers of 2026-12-25 (`starts.json`; the ones before were too old: hardly any started at a sentence), before > after:

| | Within 2 s | Within 0.5 s | Within 0.2 s |
|---|---|---|---|
| Talking, with a recipe (96 cuts) | 68% > 75% | 59%, same | 43% > 51% |
| Talking, without | 66% > 73% | 57%, same | 41% > 49% |
| The rest, with a recipe (416 cuts) | 86%, same | 61% > 63% | 47% > 48% |
| The rest, without | 83%, same | 56% > 60% | 44% > 46% |

- Talking is only three videos (biscuit, pasta, hollandaise), 208 starts, 140 of them at a sentence: 126 went to a cut, 66 stayed with the voice, 16 where they were. None got worse. Of the rest, 12 starts did (0.4 to 0.5 s, onigiri and applesauce).
- **The last sentence still going at the new start, with more than 0.3 s left: 58 of 208 (56 before), so this isn't what causes it.** Nothing changed about it: for the planner. Pasta 13, 15 and 21.44 s (32 starts, 7 to 15 s left), hollandaise 124.63 and 130.88 (15, 5 to 7 s), biscuit 1.06, 4.75, 6.81, 9.06 and 34.38 (11, 0.5 to 7 s).
  Those are long sentences that carry on over several cuts, as the test heard them.

## The exact moment (2026-12-23), before the voice counted

Pictures are a second apart, so a start was up to a second off even at the right shot. `_shared/tighten.ts`
halves the gap round a shot change four times, or goes to the pause before the sentence in a long take. No
AI. Tried on 240 earlier answers (`score_exact.ts`, 552 cuts each row), with the marked answers first moved
to the real shot change: they were up to half a second off themselves.

| | Within 2 s | Within 0.5 s | Within 0.2 s |
|---|---|---|---|
| With a recipe | 91% to 92% | 56% to 63% | 17% to 55% |
| Without | 76%, same | 50% to 53% | 18% to 48% |

What's left is mostly starts at the wrong shot, which this can't fix. Not tried: one more question about
the doubtful ones.

## The first test (2026-12-22)

**With a written recipe it passes. Without one it finds enough cuts but gets the number of steps
wrong too often.** The owner said go: a first pass to fine-tune, with a second pass on the number of steps.

Method: hard cuts from tiny frames half a second apart; then `deepseek-flash` sees labelled grids of
one frame a second, the cut times and (if there is one) the recipe; then a second look at closer
frames wherever a step begins inside a long take. No sound is used at all, so every run is a silent
one. 15 Commons videos, 3 rounds each.

| | Cuts within 2 s (pass: 80%) | Step count within one (pass: always) | Extra cuts a video |
|---|---|---|---|
| With the recipe | 190/207, 92% | 45/45 (it's told how many) | 0.4 |
| No recipe | 167/207, 81% | 37/45 | 1.3 |
| Equal parts, for comparison | 24/50, 48% | | |

| Cuts within 2 s | With the recipe | No recipe |
|---|---|---|
| 6 demo videos | 93% | 83% |
| 6 other short ones | 95% | 79% |
| 3 of about 2.5 minutes | 86% | 81% |

- Two frames a second instead of one: no better with a recipe, more extra steps without. Not worth it.
- Cost: about 2,400 tokens in and 220 out; under $0.002 a video at DeepSeek's peak price
  ($0.30 and $1.20 a million, read 2026-12-22). The model takes 2 seconds, 4 at worst.
- Hardest: one long take without cuts (lavash), hand-held close-ups (onigiri), and steps that flow
  into each other (the berry cake).

**How far to trust this.** The real step starts were labelled by Claude from frames, before any
model ran, not by the videos' makers; where a stage begins is partly taste. None are the owner's
own videos (they've been deleted). The second-round cut finder was adjusted after seeing three
misses in these videos. Nothing over 3 minutes was tried, and nothing with captions or speech.

**The demo recipes' own steps** don't all match their footage: biscuit has an intro that isn't
there (the pork starts at 0, not 2); onigiri has a step that's never shown (laying the film) and
its salting starts at about 7.5, not 2; soup's first step starts at 4.25, not 2. Lavash has no
intro either. The test uses corrected steps (`scripts/split/truth.json`); the app's demos are unchanged.

**Time on a real phone to read the frames:** the app logs it to `client_logs` (area `split`).

## Pasted ingredients on the right steps (2026-12-23)

`scripts/split/score_place.ts` on 13 pasted recipes (`place_cases.ts`), 5 rounds. Nine are lists with no steps, six of
them on Salt's own steps for our test videos; four are recipes with their own steps. Marked by hand.

| | Before: shared words, or where reading put it | One question to DeepSeek |
|---|---|---|
| A list with no steps, on the right step | 310 of 450 (69%) | 450 of 450 |
| A full recipe, on the right step | 165 of 170 (97%) | 170 of 170 |
| Divided amounts right | 15 of 45 | 45 of 45 |
| Seconds, middle and slowest | none | 0.9 and 1.4 |

- What helped: the recipe's own headings outrank what was seen; "listed on more than one line" is divided already; writing
  the sum out ("400 g: half is 200, then 100, leaves 100"); and doing the proportions in code, from the amounts Salt saw.
- Letting it think first got the same marks and took 6 to 9 seconds.
- The rules were tuned on these same recipes, so new ones will do a little worse.
- "White pepper" in the chicken video isn't scored: the recipe says marinade, but the cook also sprinkles it at the end.

## The cook's words come first (2026-12-23)

The rules agreed with the owner, all in `supabase/functions/_shared/rules.ts`. 14 videos, 5 rounds, talking and silent apart
from now on. "Talking" is only where the cook gives instructions for the dish: biscuit, pasta, hollandaise. Their answers
were marked again by the rules (the biscuit's sauce is XO sauce, pasta had no tomato paste step). ugandan is left out: it
names what's in the pot, and its steps can be counted in several ways. The test now gives sentences, as `hear` does.

| | | Cuts within 2 s | Right number of steps | Within one | Starts inside a sentence |
|---|---|---|---|---|---|
| Talking, no recipe | before | 56 of 60 | 8 of 15 | 15 | 41 |
| | after | **60 of 60** | 8 of 15 | 15 | 25 |
| Talking, with a recipe | before | 55 of 60 | (given) | | 45 |
| | after | **60 of 60** | | | 15 |
| Silent, no recipe | before | 199 of 260 | 22 of 55 | 48 | |
| | after | **211 of 260** | 16 of 55 | 44 | |
| Silent, with a recipe | before | 237 of 260 | (given) | | |
| | after | **240 of 260** | | | |

- Asking first what the voice does ("recipe" or "other") is what made it safe: without it, general tips over a silent
  video (mealprep) were taken as instructions, and silent videos fell to 72%.
- Most of what still starts inside a sentence is pasta, where 28 seconds are one sentence.
- The number of steps in silent videos got a little worse. That's next, in "Faster, where quality holds".
- Three talking videos are few, and the rules were tuned on them. The eight new demos are the real check.

## Two transcripts, then steps (2026-12-23)

What's heard (`hear`) and what's seen (`look`: the words on screen and what the hands do, from pictures 850 on the long side)
go to one question with the small pictures and the pasted recipe. The second look is gone, and so are the limits that
squeezed short videos. 14 videos, only 2 rounds (the owner: a quick look is enough).

| | Cuts within 2 s | Steps within one |
|---|---|---|
| Talking, no paste | 22 of 24 | 5 of 6 |
| Talking, pasted | 24 of 24 | 6 of 6 |
| Silent, no paste | 87 of 104 (84%, was 77%) | 17 of 22 |
| Silent, pasted | 94 of 104 | 21 of 22 |

- Asking for a step for each stage "the cook would sum the recipe up in" matters: asked for the stages and their shots
  instead, it found 92% of the cuts and three to nine steps too many.
- Five silent videos (`scripts/split/silent.json`), read by eye: with overlays every amount, time and temperature comes through
  ("Bake 15 minutes, until the internal temperature is 145 °F"). Without, foods are named well, sauces less so.
- The first step comes 1.7 s after everything's read (4 s before), and a part of 15 seconds takes about 3 s to look at.

## Together AI against DeepSeek (2027-01-01)

The same model (`DeepSeek-V4.1-Flash-1017`, thinking off) at Together's US address, against today's, on the app's own splitter. Two rounds of every labelled video.

| | DeepSeek | Together |
|---|---|---|
| Talking, no recipe: cuts / ingredients / wrong | 24/24, 59/74, 3 | 24/24, 60/74, 1 |
| Talking, with recipe | 24/24, 60/74, 1 | 24/24, 61/74, 0 |
| Silent, no recipe | 88%, 149/168, 15 | 87%, 158/168, 18 |
| Silent, with recipe | 93%, 150/168, 20 | 86%, 153/168, 17 |
| Silent with recipe, step count exact | 15 of 22 | 10 of 22 |

**Time.** DeepSeek: first step 2.4 to 2.6 s, whole 3.2 to 3.4 s (asked from GitHub). Together: first step 1.7 s, whole 2.9 s, the middle of 23 answers on talking videos, timed on our server. The scorecard's own Together times are wrong: a streamed answer reaches GitHub through `rehearsal` all at once.

**Cost.** About 0.3¢ a video at list price ($0.30 a million tokens in, $1.20 out); the $15 credit is over 4,000 videos. The runs took about 25¢ of it.

