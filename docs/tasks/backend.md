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

- **Waits come from the recipe or the video, or not at all** (owner, 2026-12-23). `timing` reads only the steps' own words
  today, so a time that was pasted or said but didn't make it into the step is lost, and the app then asked for it. Give it
  the pasted recipe and what Salt heard and saw, and take the time from there. If nobody gave one, leave that wait out,
  and the whole timer when it has no waits left. Never a guess. The frontend builder removes the question.

## Next: two transcripts, then steps

The owner, 2026-12-23, after a silent video went badly. Do this before the rules file and the eight videos; build the
rules below into it.

**Want:** Salt writes down what's **heard** and what's **seen** separately, and a last question puts those two and the
pasted recipe together into steps, words and ingredients.

- **Seen:** for each moment something changes, the words on screen copied exactly, and what the hands do to which food.
  Text overlays are how most silent TikToks and Reels give the recipe, so without a voice they're the creator's words:
  they decide the steps, amounts and times.
- Send pictures big enough to read (long side about 850). At today's 200 wide, big overlays are read and small ones missed.
  Read the video in parts of about 15 seconds, all at once, starting while it's being heard.
- **The last question needs the pictures too, not only the two transcripts.** Tried on five silent videos (branch
  `media/look`, `scripts/media/look.ts`; its prompts are a start). With overlays, two transcripts beat today: every
  ingredient, and "marinate 3 hours". Without overlays, words alone did worse than today: "pale liquid", "dough" for
  mozzarella. Naming food takes the picture and the whole dish. It took about 3 seconds more and 1 to 1.3 cents a video.
- **Keep both transcripts** with the draft: merge, split and pasted ingredients can use them, and we can see what Salt saw.
- **A paste no longer decides how many steps there are.** In the owner's try Salt had found 8 steps, the caption they
  pasted was read as 2, and the video was forced into 2 (`client_logs` 137). Pasted words, amounts and order win, but a short
  method is filled in from the video, and a step is split where the video clearly shows two.
- Amounts: pasted, then said, then on screen, then a guess from the pictures.
- **Fit it to videos under a minute.** Nearly every cooking Reel the owner sees is that short (2026-12-23), so that's what most
  first uploads will be: fast cuts, overlays, the recipe in a pasted caption. Today's limits come from longer ones and
  squeeze them: at most 7 steps in 60 seconds, "a step of less than 5 seconds is rare", and steps of 4 seconds or less get
  joined. Go by what the cook does, not by how long it's on screen. Longer videos still have to work.
- **Must hold:** nothing reshuffles once it's on screen, and the wait after Skip or Continue is no longer than now.
- **Done when** the owner has tried a silent video with overlays, one with a voice, and a short pasted caption.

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
