# Splitter test results

**The app's own version** (`supabase/functions/_shared/split-video.ts`, scored by
`scripts/split/score_app.py`, 2026-12-22): it sends frames one by one instead of in grids, reviews the
number of steps, and then checks against the voiceover (Whisper here, Mux captions in the app).
Same 15 videos. With a recipe 87% of cuts within 2 s (1 round). Without one 78%, and the number of steps
within one on 25 of 30 (exact on 12), up from 17 of 30 before the second pass. Hollandaise's 90-second
talking intro ends within 1.5 s of the right place only because of the voiceover. The prompts were
adjusted on these same videos, so expect a little worse on new ones.

## The first test (Task 2 of `docs/tasks/split-video.md`), 2026-12-22

**With a written recipe it passes. Without one it finds enough cuts but gets the number of steps
wrong too often.** The owner decides what happens next; Tasks 3 to 7 haven't started.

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

**Time on a real phone to read the frames:** not measured yet. The app logs it to `client_logs`
(area `split-frames`) the first time a video is picked: `src/features/create/measure-frames.ts`,
temporary.

**Run it again, or with another model:** add the model to `scripts/split/models.json` (any
OpenAI-style chat API that reads images), name it in `score.json`, push to the `split-test` branch
(`scripts/split/run` says which script). Results land on `ci/split-test`. Remove the workflow, that
branch and `measure-frames.ts` once the owner has decided.
