# New recipe: one overview you check, edit and publish

Owner's brief, 2026-12-22. **The owner approved the prototype on 2026-12-23: build what it shows.**
`prototypes/recipe-overview/index.html`, live at https://claude.ai/artifact/2QCcVPq4oEq8HAW1BCcUje.
Its ✕ menu ("Look around") is only for the prototype; in the app ✕ closes and saves the draft, as now.
Its video is stills, its words are samples and its waits are shortened.

Work on `feature/backend`, follow "Definition of done" in `AGENTS.md`, and ship one task at a time, in
order. Show light and dark screenshots. Delete this file when every task is done. Where this differs
from anything built earlier for new recipes, this wins.

**The flow:** pick a video. It stays at the top while Salt asks for the written recipe (paste, type or
skip). The steps land below it, and the page becomes the overview, where the creator checks, edits and
publishes. It's one screen throughout. Splitting and playback are tools they open only to fix something.

**Two rules from the owner:**

- **Quality decides. Speed and cost only break ties.** Never give up accuracy to be faster.
- **Never show a reshuffle.** Steps land once, already right. Nothing on screen moves, merges or
  disappears unless the creator does it.

## 1. Choose the model: done

Claude Haiku scored below DeepSeek, so salt stays on DeepSeek (`docs/split-video-results.md`). See Task 7
for what's still to settle about how it's asked.

## 2. Close a gap in paid recipes: done

## 3. The new-recipe screen

One screen replaces the paste, chapters and details screens (`src/app/create/recipe`, `chapters`,
`details`). It opens as soon as a video is picked. **The video never leaves; only what's under it changes.**

### First: "Got the recipe written down?"

- The video plays silently, centred, about 40% of the screen's height. Below: "Paste it and your amounts
  will be exact. Notes or an Instagram caption work too." Buttons: **Paste recipe**, and under it
  **Type it** and **Skip**.
- **Salt works in the background from the moment the video is picked:** it hears, watches and splits
  while the creator decides. So Skip has little or nothing left to wait for.
- **Paste recipe** drops the text in without opening the keyboard. It shows the first lines with "Show
  all", and the buttons become Clear and **Continue**. Tapping the text edits it.
- **Type it** shrinks the video to a thumbnail above the text box, so it stays in view with the keyboard up.
- Then Salt splits for real:
  - **Text with steps:** split again with those steps. The earlier split is thrown away, never shown.
  - **Ingredients only:** keep Salt's own steps and put in the real amounts.
  - **Skip:** use Salt's own split, once its number of steps has been reviewed.
- iPhones pause an app when its user leaves, and the creator may leave to copy their recipe. Listening
  and watching must carry on where they stopped when they come back.
- Playing the video while its frames are read may slow the reading. Measure it on the phone. If it does,
  show a still frame until the reading is done.

### Then: the steps land

The owner's rule: never leave the creator waiting with nothing moving. Everything shown is real, never
a timed animation or a made-up percentage.

- **Listening** (on the first screen, over the video): when the words come back, show a few passing by,
  in quotes, so the creator sees Salt heard them. Skip this for a silent video.
- **Watching** (same place): the frames land one by one on a thin strip as the phone reads them.
- **Writing:** the video goes full width and a little shorter. Title and rows are below, with
  placeholders for the steps. Each step appears the moment it's whole: thumbnail, words, ingredients.
  The ingredient count grows with them.
- One status line on the video says which part it's on: "Listening to your video", "Watching for steps",
  "Matching your recipe to the video", "Writing step 3 of 7". It ends on "7 steps ready. Check the
  amounts.", or "Amounts are from your recipe" after pasting, then fades.
- Nothing from Salt's own split shows before its number of steps is final (Task 7). After that a step
  never moves or disappears by itself.
- A light haptic as each step lands. With reduced motion, rows appear without moving. VoiceOver hears
  the start and the end, not every row.
- Past 15 seconds: "Still going. Longer videos take a bit more time."
- The creator can already type a title. Never change anything they've touched.

### Last: the overview

- It looks like the Overview fans see in cook mode, so what the creator checks is what fans get. Move
  the shared parts to `@/ui` or `@/lib`; features can't import each other.
- Top to bottom: video, title, description, Serves, "Who can cook it" (Everyone / Subscribers), the
  ingredients row, then the steps. Keep everything the details screen does now: emailing subscribers,
  payout setup and timing edits. Publishing before the upload finishes works as it does now.
- Once the video has scrolled away, a bar at the top holds ✕ and the title.
- **Ingredients show in both places and are edited in one: the step.**
  - **Above the steps, one closed row:** "15 ingredients", with **4 to check** when there are guesses.
    It opens to the full list as fans see it, repeats added up, each row saying which step it's from.
    Tapping a row goes to that step. Nothing is edited in the list.
  - **In each step, all of its ingredients**, never cut short, with Add ingredient. Tap one to edit it in
    place with the existing entry fields.
- Each step: thumbnail, words, its timer if it has one (tap to change it), ingredients, and ⋯.
- Keep the marks that exist on steps: "Check this cut", and where the video and the recipe disagree.
- **Tap any text to edit it in place.**
- **Preview** and **Publish** are pinned at the bottom. Preview opens the full video player as fans will
  see it, then comes back here. If Salt is still working, tapping either says "Almost done".
- If Salt fails or there's no connection: keep the video as a single step, and offer Try again. The
  creator can split, write or paste from there.
- Saved drafts open here. Convert old ones, so nobody loses work.

## 4. Fix a step

- **Tap a step's thumbnail** to watch that step on a loop. A button there says **Adjust when step
  starts**. It isn't there for the intro, or for step 1 when there's no intro.
- It shows the drag bar on a strip of only the previous step and this one. The video follows the
  finger to the exact frame, and plays from the new start on release. The bar can't pass the start of
  the previous step or the end of this one. Reuse the bar and the stretching strip that exist.
- **⋯ on each step:** "Merge with step above", "Merge with step below", and "Split this step" (play to
  the moment, then "Split here"). Merging joins words and ingredients in order, with Undo.
- Keep a way to say the first part is or isn't an intro, in the same menu.

## 5. Paste later, from the overview

- After a Skip, a card under the ingredients row says "Have it written down? Get exact amounts." with
  **Paste recipe**. It goes away once a recipe has been pasted. It uses `read-recipe` as it is.
- If the pasted text has steps, ask "Use your written steps too?": **Just the ingredients** or **Use my
  steps too**. Never change the steps without asking. If it has none, fill in the ingredients.
- What's pasted replaces Salt's guesses. What the creator typed stays. Undo brings everything back.
- Ingredients that fit no step show as "Which step uses these?"

## 6. Guessed amounts never slip through

- Guesses stay marked ("About 2 tbsp") until the creator confirms or changes them.
- **4 to check** opens the first guess in its step, ready to edit, with **Looks right**. Confirming goes
  straight to the next one. After the last: "All amounts checked".
- Tapping Publish with unchecked guesses asks once: "4 amounts are guesses. Check them?" with **Check
  them** (goes to the first), **Use them** and **Publish without amounts** ("As needed").
- This replaces the "Use estimated amounts" switch.

## 7. Make the split faster

- **Only where quality holds.** If a faster way scores worse on cuts, step count or ingredients, don't use it.
- **Keep the second look at the number of steps.** Run it before anything shows, then stream the words
  while the cuts are fine-tuned (Task 8). With a pasted recipe the number is known, so stream straight away.
- **DeepSeek answering one line at a time looks good** (`ci/split-test` run 51271957781, 2 rounds, no
  plan line, against what the app does now):

  | | Cuts within 2 s | Count within one (exact) | Ingredients, wrong | Seconds, to first step |
  |---|---|---|---|---|
  | With a recipe, now | 124/138 | given | 203, 1 | 4.4, 4.4 |
  | With a recipe, by line | 129/138 | given | 219, 11 | 2.9, 1.5 |
  | Without, now | 107/138 | 24/30 (13) | 212, 9 | 7.1, 7.1 |
  | Without, by line | 112/138 | 26/30 (6) | 212, 3 | 4.1, 2.1 |

  Two things to fix before switching: more wrong ingredients with a recipe, and fewer exact counts
  without one, which the second look should bring back. Score it with that look included.
- Runs differ by a few points, so compare the finalists over at least 5 rounds. Luck shouldn't pick.
- What the creator feels is the wait after Continue or Skip. The pictures and the words are read while
  they're on the first screen, so most of it should be over by then. If they tap at once, aim for the
  first step within 8 seconds of picking the video.
- **Reading pictures didn't get faster with half as many:** 157 frames took 7.1 seconds and 79 took 7.8
  (`client_logs` ids 50 and 54). Find out why. The film strip was reading its own frames at the same
  time (ids 52 and 53), so they may be competing. Also try fewer frames where the picture hardly
  changes, scored on the test videos.
- A 79-second video took 19.2 seconds on the owner's iPhone (`client_logs` id 55, 2026-12-23 05:58
  UTC). Hearing it took 1.4 seconds, reading frames about 6, and the AI calls 15.7.
- Aim for under 10 seconds for a video this long, without scoring worse on the test videos. Look for
  calls that can run at once, start before every frame is in, or become one.
- One earlier try failed on a dropped request (id 48). Try again once before showing an error.

## 8. Fine-tune the cuts while the words are being written

The owner's idea: a quick first guess, then move each cut to the exact moment while Salt writes the
steps, so it adds no waiting. Pictures are a second apart, so today a cut can be up to a second off even
when Salt picked the right moment.

- **Where the shot changes near a cut:** halve the gap. Read the frame in the middle, see which side
  the change is on, and repeat 3 or 4 times. That finds the change to about a tenth of a second with a
  few frames a cut, and no AI.
- **Where it doesn't (one long take):** use the voiceover. Start the step just before the sentence that
  begins it, in the pause if there is one. With no speech, leave the cut where it is.
- **When Salt isn't sure of the moment itself:** one more question at most, for all the doubtful cuts
  together, with closer frames and the words either side. This is for cuts that are in the wrong place,
  which halving the gap can't fix.
- Start as soon as the number of steps is settled. A cut may shift by a second or so without being shown. Never
  move one the creator has touched, or any after they've opened that step, previewed or published.
- **Score it stricter:** report cuts within 0.5 seconds as well as within 2, before and after. First
  check the marked answers are that exact themselves, against the real shot changes.
- Keep it only if both scores hold or improve, and the wait doesn't grow.

## Tests to include

A video with no speech; no connection; leaving to copy a recipe and coming back; Skip tapped at once;
pasting only ingredients; pasting steps; publishing with unchecked guesses, free and paid; pasting after
editing; reopening an old draft; a paid recipe with no intro, seen signed out; merging down to one step.
