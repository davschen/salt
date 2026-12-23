# New recipe: Salt splits the video for you

Owner's brief, 2026-12-22. Work on `feature/backend` and follow "Definition of done" in `AGENTS.md`.
The owner approved this flow, so build it without a prototype and show light and dark screenshots.
Ship one task at a time, in order. Delete this file when every task is done.

**The flow:** pick a video, paste or write the recipe, and Salt splits the video, writes the steps
and adds ingredients. The creator lands on today's chapters screen, already filled in, and can edit
it or go straight on.

**The model may change.** The owner may move from DeepSeek to Claude Haiku before launch. Keep the
provider, model name, key and request format in one file, `supabase/functions/_shared/ai.ts`, used
by every function here and by `timing`. Prompts and answer checks must not depend on the provider.

**The owner's decision after Task 2 (2026-12-22):** build Tasks 3 to 7. The split is a first pass
the creator fine-tunes, so it's used with and without a written recipe, as tested.
**A second pass after the steps are written (owner, later the same day):** check that the video is cut
into the right number of steps, and merge extras. Intros are the tricky part: they show cooking while
the voiceover only says what's coming. So scan the whole transcript for where the creator starts
instructing; everything before that is one intro. **Also suggest ingredients just from watching the video**, on the step
where each goes in (see Task 6).

## 1. Paid previews are 10 seconds

- Locked recipes play the whole intro today, or nothing without one. The product brief says 10
  seconds. Fix the `play` action of the `video` function (`asset_end_time`) and `player.tsx`.
- Use one constant for the length. If the video is under 20 seconds, preview half of it.
- Preview from the start, with or without an intro. Check the Home cards and paywall too.
- Don't change who can read step text.

## 2. Test the splitter, then stop

- **Find hard cuts:** compare frames about every half second and note where the picture changes.
- **Choose steps:** send the model small, time-labelled frame grids, the hard cut times and the
  written recipe. It picks which cuts start a step. For long unedited takes, look again at closer
  frames.
- **Where:** a temporary GitHub workflow using the `DEEPSEEK_API_KEY` secret, model
  `deepseek-flash` (it reads images). Push the results to a `ci/` branch.
- **Score it** on the demo videos and any the owner has split by hand. First check that the demo
  steps match the footage. Test with and without a written recipe, and with no sound.
- **Pass mark:** 8 in 10 cuts within 2 seconds, and the step count off by one at most.
- Keep the test reusable, so another model can be scored on the same videos.
- Report the cost per video, and the time on a real phone to read the frames. JavaScript can't read
  pixels from the phone's thumbnails directly: try tiny resized copies, or compare on the server.
  Use each thumbnail's actual time, not the one requested.
- **Stop and show the owner the results.** If it fails, the owner decides whether splitting stays
  manual. Tasks 3 to 5 are useful either way.

## 3. Give steps an id

- Drafts key text, ingredients and timing by start time, so moving a cut would lose the words.
- Change to `steps: { id, start: number | null, text, ingredients, timing, touched }[]`, and convert
  saved drafts.

## 4. Read the recipe (server)

- New Edge Function `read-recipe`: signed-in only, up to 10,000 characters. Stream one checked JSON
  object per line, not one big JSON object.
- It returns title, description and servings, then each step with its ingredients, then any
  ingredients left over. If the text isn't a recipe, it says so.
- The text is data, never instructions. Never log it.
- Tidy rough notes, but never invent a step, amount or time. Aim for under 120 characters a step,
  and keep times, temperatures and signs of doneness.
- Fold steps with nothing to film ("preheat the oven") into the next one.
- Put each ingredient on the step that first uses it.
- Drop hashtags, emoji and percentages like "(2.5%)". Keep real notes. Yields like "three 12-inch
  pizzas" go in the description, not servings.
- In `src/lib/ingredients.ts`, show g, kg, ml and l as decimals: "0.3 g", not "⅓ g".

## 5. Paste or write

- After picking a video, show one text box: "Paste or write your recipe". Hint: "Rough notes or your
  Instagram caption work too." Buttons: **Make steps** and **Skip**.
- Read the stream with `expo/fetch`. Steps appear one at a time.
- Ingredients but no steps: "Got your ingredients. We'll find the steps in your video."
- Fill title, description and servings only where empty. On failure, keep the text and offer Try
  again.

## 6. Split the video (server)

- New Edge Function `split-video`, using the method from Task 2. It runs from the phone's frames,
  before the upload finishes.
- With written steps, it places them. Without them, it writes the steps too. Amounts come only from
  the recipe, speech or on-screen text.
- **Ingredients from watching:** without a written ingredient list, name what the frames show going
  in, on the step where it goes in. Take the best guess: it's a first pass, and the creator changes
  what's wrong. No amount unless it's said or written on screen. Never mix them into a written
  ingredient list.
- **Second pass:** right after the first split, look at the steps as a list and merge what is one step
  (an intro in several parts, one action in two shots). Again when the transcript is ready: find the
  first moment the creator instructs, and end the intro there. A silent video keeps the first check.
- Turn on Mux captions in the `upload` action. When ready, use them to improve cuts and words the
  creator hasn't touched. Never reword a written recipe.
- Check that the upload belongs to the caller. Delete the caption track after reading it, because it
  could leak paid steps.
- Every step always gets a place. If unsure, use the best guess and mark it "Check this cut".
- If the video and recipe disagree, show it on the step: "You say 2 tsp in the video", with **Use 2
  tsp** and **Keep 1 tsp**.

## 7. The filled-in chapters screen

- Headline: "We split your video, wrote the steps and added ingredients." While working: "Splitting
  your video". Cuts drop onto the strip one by one; with reduced motion, all at once.
- **Next** works as soon as the first split is done. Nothing has to be checked. After Next, Salt
  stops changing things.
- **Grab bar** on every cut, with at least a 44 pt touch area. While dragging, the strip stretches
  (reuse the current zoom) and the video shows that exact frame. On release, it plays from there. If
  bars overlap, the selected step's bar wins. Add a VoiceOver way to move a cut by half a second.
- **Unsplit** asks "Merge with which step?" and lights up only the steps before and after. With one
  neighbour, merge at once and offer Undo. Join words and ingredients in order.
- **Split** stays as it is.
- Never change anything the creator has touched.
- If the splitter fails or there's no connection, fall back to today's manual screen and keep the
  words.

## 8. Hear the video before it uploads

Owner's request, 2026-12-22. Today the voiceover check waits for the whole upload and then for Mux's
captions. The sound alone is tiny, so send it first and check the split within seconds.

- **Get the sound off the phone without the video.** Phone videos usually carry AAC sound already, so
  copy it out as it is, with no re-encoding. Try it in plain JavaScript first: read the file in pieces
  with `expo-file-system` (never the whole video in memory), find the audio track, and write an
  `.aac` or `.m4a` file. That should run in Expo Go. **Test it on a real iPhone and Android phone
  before building the rest.** If it can't be done without a native module, stop and tell the owner.
- **New Edge Function `hear`,** signed-in only: takes the audio (cap the size and length), sends it to
  AssemblyAI's pre-recorded API and returns the words with their times. Check that a transcript
  belongs to the caller before returning it. Delete it at AssemblyAI once read. Never log it.
- Model `assemblyai-stt-3-7`, with automatic language detection. Keep the provider, model and key in
  one file, like `_shared/ai.ts`, so it can be swapped. The key is the function secret
  `ASSEMBLYAI_API_KEY`, set by the owner.
- Feed the words into the existing voiceover check (`listen` in `_shared/split-video.ts`), in place of
  Mux's caption lines. Everything the creator has touched stays theirs, as now.
- **Fall back to Mux captions,** exactly as today, if the key is missing, the sound can't be read or
  AssemblyAI fails. If the sound was heard, don't ask Mux for captions at all.
- Report the time from picking a video to the checked split, before and after, on a real phone, and
  score it with `scripts/split/score_app.py` against the current numbers.
- **Later, once Salt has its own build:** the phone's own speech recognition can go first on iPhone,
  with AssemblyAI as the backup and for Android. Don't build this yet.

## Tests to include

Ingredients with no steps; text that isn't a recipe; text that tries to give instructions; a silent
video; losing connection halfway; reopening a draft mid-split; tapping Next before captions arrive.

Paste test: "350g bread flour 150g all purpose flour 12.5g salt (2.5%) 0.3g instant dry yeast (.06%)
310g cold water (62%) 10g olive oil (2%) 10g sugar (2%) (ommit if using open flame oven outdoor)".
Expect 7 ingredients, no steps and exact gram amounts.
