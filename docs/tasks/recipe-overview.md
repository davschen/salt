# New recipe: one overview you check, edit and publish

Owner's brief, 2026-12-22, approved in chat: build it without a prototype and show light and dark
screenshots. Work on `feature/backend`, follow "Definition of done" in `AGENTS.md`, and ship one task
at a time, in order. Delete this file when every task is done. Where this differs from anything built
earlier for new recipes, this wins.

**The flow:** pick a video, and Salt opens an overview of the finished recipe, filling itself in. The
creator checks it, edits anything, and publishes from there. Two screens instead of four. Splitting
and playback become tools they open only to fix something.

## 1. Move to Claude Haiku, if it holds up

- Run only Claude Haiku (`claude-haiku-5-5`) on the same test videos, two ways: one call with the
  pictures and the transcript together (the owner's idea), and the passes the app makes now. Don't run
  DeepSeek again: its scores are in `docs/split-video-results.md`.
- Ask for the answer one step per line, so it can be shown as it's written (Task 3).
- **Plan first, then write.** A model that writes step by step can't go back and merge two steps. So the
  first line of its answer is the plan: where the intro ends and when each step starts. The steps follow,
  one per line, and must match it. Score the one call with and without the plan line.
- Compare cuts within 2 seconds, step count, right and wrong ingredients, cost, seconds per video,
  and seconds until the first step is ready.
- **If either way scores about as well as DeepSeek (within 3 points on cuts, no worse on step count),
  switch the app to it,** the faster one if both do. The owner prefers Haiku, so there's no need to ask.
  If neither does, stay on DeepSeek and show the owner the numbers.
- The owner has added `ANTHROPIC_API_KEY` to GitHub and Supabase. The `split-test` workflow passes only
  the DeepSeek key today, so add this one. Anthropic's request format differs: read its current docs.
  In the app, only `_shared/ai.ts` should need to know the provider.
- Check `read-recipe` and `timing` too, since they use the same file.

## 2. Close a gap in paid recipes

- The policy "the intro is free; other steps need access" frees `position = 0`. On a paid recipe with
  no intro, position 0 is step 1, so anyone can read its words, ingredients and amounts. Free it only
  when the recipe has an intro. Check what locked screens and search show afterwards.
- Ingredient names on paid recipes stay locked too, as the database does now: for some creators the
  names are the secret. Update `docs/product-brief.md` and `docs/information-architecture.md`, which
  say everyone sees the names.

## 3. The overview screen

- Replaces the paste, chapters and details screens (`src/app/create/recipe`, `chapters`, `details`).
  It opens as soon as a video is picked.
- It looks like the Overview fans see in cook mode, so what the creator checks is what fans get. Move
  the shared parts to `@/ui` or `@/lib`; features can't import each other.
- Top to bottom: intro or cover, title, description, servings, free or paid, ingredients, then the
  steps with thumbnail, words, ingredients and timing. Keep everything the details screen does now:
  emailing subscribers, payout setup and timing edits. Publishing before the upload finishes works as
  it does now.
- **Ingredients belong to steps.** The list at the top gathers them all, and each row says which step
  it's from. It's the main place to check them, because for paid recipes they're what fans pay for.
  Editing a row changes it in both places. Adding one at the top asks "Which step uses this?"
- Keep the marks that exist on steps: "Check this cut", and where the video and the recipe disagree.
- **Tap any text to edit it in place.** Ingredients use the existing entry fields.
- **Show the work as it happens** (see "While Salt works" below). The creator can already type a title.
  Never change anything they've touched.
- **Publish** is pinned at the bottom. If Salt is still working, tapping it says "Almost done".
- **Preview** opens the full video player as fans will see it, then comes back here.
- If Salt fails or there's no connection: keep the video as a single step, and offer Try again. The
  creator can split, write or paste from there.
- Saved drafts open here. Convert old ones, so nobody loses work.

### While Salt works

The owner's rule: never leave the creator waiting with nothing moving. Everything shown is real, never
a timed animation or a made-up percentage.

- **At once:** the video plays silently at the top, with placeholder rows for the steps below.
- **Listening:** when the words come back (1 to 2 seconds), show a few of them passing by, in quotes, so
  the creator sees Salt heard them. Skip this for a silent video.
- **Watching:** the frames land one by one on a thin strip under the video as the phone reads them.
- **Writing:** stream the model's answer and add each step the moment it's whole: thumbnail, words, then
  its ingredients. The list at the top grows with them.
- One status line says which part it's on: "Listening to your video", "Watching for steps", "Writing
  step 3". It ends on "7 steps ready. Check the amounts."
- To make that possible, the call that writes the steps answers one JSON object per line, in order, like
  `read-recipe`, and each line is checked before it's shown. The plan line gives the
  number of rows and their thumbnails straight away, before any words. If the split still needs several calls,
  stream the last one. A step on screen never moves or disappears by itself.
- A light haptic as each step lands. With reduced motion, rows appear without moving. VoiceOver hears
  the start and the end, not every row.
- Past 15 seconds: "Still going. Longer videos take a bit more time."

## 4. Fix a step

- **Tap a step's thumbnail** to watch that step on a loop. A button there says **Adjust when step
  starts**. It isn't there for the intro, or for step 1 when there's no intro.
- It shows the drag bar on a strip of only the previous step and this one. The video follows the
  finger to the exact frame, and plays from the new start on release. The bar can't pass the start of
  the previous step or the end of this one. Reuse the bar and the stretching strip that exist.
- **⋯ on each step:** "Merge with step above", "Merge with step below", and "Split this step" (play to
  the moment, then "Split here"). Merging joins words and ingredients in order, with Undo.
- Keep a way to say the first part is or isn't an intro, in the same menu.

## 5. Paste, as a button

- **Paste my recipe** sits above the ingredients. It uses `read-recipe` as it is.
- What's pasted replaces Salt's guesses. What the creator typed stays.
- If the pasted text has steps and the creator hasn't changed any, split again with those steps, which
  scores better. Otherwise fill in the ingredients only.
- Ingredients that fit no step show as "Which step uses these?"

## 6. Guessed amounts never slip through

- Guesses stay marked ("About 2 tbsp") until the creator confirms or changes them.
- Tapping Publish with unchecked guesses asks once: "4 amounts are guesses. Check them?" with **Check
  them** (goes to the first), **Use them** and **Publish without amounts** ("As needed").
- This replaces the "Use estimated amounts" switch.

## 7. Make the split faster

- What the creator feels is the time to the first step on screen: aim for under 8 seconds. The one call
  needs the words and the pictures first. They're read side by side, so the pictures set the pace.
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
- Start as soon as the plan line arrives. A cut may shift by a second or so without being shown. Never
  move one the creator has touched, or any after they've opened that step, previewed or published.
- **Score it stricter:** report cuts within 0.5 seconds as well as within 2, before and after. First
  check the marked answers are that exact themselves, against the real shot changes.
- Keep it only if both scores hold or improve, and the wait doesn't grow.

## Tests to include

A video with no speech; no connection; publishing with unchecked guesses, free and paid; pasting after
editing; reopening an old draft; a paid recipe with no intro, seen signed out; merging down to one step.
