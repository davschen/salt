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
