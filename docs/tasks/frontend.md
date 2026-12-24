# Frontend builder: tasks

Every screen and how it looks and feels. Do them in order, one at a time. How two builders share one branch
is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`: add your own line there
first. Take a task out when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/frontend` on the owner's board first (`CLAUDE.md`).

For the new-recipe screen, what the owner said since (`docs/handoff.md`, session log) wins over
`prototypes/recipe-overview/`.


## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **Bug, first: in a new session cook mode's video plays from the very beginning** (owner, 2026-12-24: "video starts from scratch any time I'm in a new session but tap on the cook mode in progress bar, even though the step number and everything else is saved. The
  video automatically plays from the beginning and doesn't show video progress at all"). Found by reading: the app opens with the last session's recipes (`src/data/cache.ts`) and asks for them again in the background; those come with new signed links. A new
  address makes `useVideoPlayer` call `replaceAsync` on the same player, which starts at 0, and nothing in `useClip` seeks again: its effect hangs on `from` and `player`, and neither changed. It then plays outside its step, so the step bar stays empty. The
  same can happen in the middle of a cook, whenever the recipe is asked for again.
  - Same video, only another token (the address up to its `?`): keep playing the link it has. Take the new one only when the old one fails (`useFreshLinks`) or before the player has begun to load.
  - When the source really is replaced, go back to where it was: the place in the step (else its start), playing if it played, and count nothing before that as progress. A time outside the step is never shown.
  - The same for the recipe player and Home's cards (`home/card-media.tsx`), which start over for the same reason.
  Tests: the address gets another token while it plays: no replace, the time goes on; the link fails, the new one comes: it's back at the same second of the same step.
- **"Next step" says what it does: "Finish step 5"** (owner, 2026-12-24: "the 'next step' button should really be a 'finished step _' button. Next isn't descriptive enough, users might just think they can scrub back and forth willy nilly"). The arrows look
  around; this button marks your step done and moves you on. `nextLabel` in `cook/steps.tsx`, at your place:
  - The step isn't done yet: "Finish step 5", wherever you land after it (the next one, a later one, or a timer: no "Back to timer" or "Go to step 8" here). It's the last thing left: "Finish cooking", in place of "Done".
  - The step is done already (you tapped it in the overview): "Go to step 8", "Back to timer" or "Finish cooking", since there's nothing to finish.
  - A step with a timer keeps its words until then: "Rest until 8:15 PM", "Finish early", "Stretch 3 of 4"; after its last round it's "Finish step 5".
  - Looking elsewhere: "Back to step 5", as now. A recipe of one step without a number: "Finish cooking".
  Tests, `e2e/cook.spec.ts` and the comments that say "Next step" go with it; the forward arrow keeps "Next step, to look".
- **The calendar's cards hug their titles** (owner, 2026-12-24: "these should hug the height of their titles. And padding on titles should match horizontally and vertically"). In `calendar/entry-card.tsx` the title has a fixed 60 (`ENTRY_TEXT_HEIGHT`): out
  with it. The card ends under its words, one to three lines, with the same room all round as you see it: 10 to the letters on every side. A `label` line has about 4 of its own over and under the capitals, so that's 10 at the sides and 6 above and below. The
  same for "Start Peking duck, by 7:30 PM" (`PREP_HEIGHT` goes too), and in Anytime, where the cards line up at the top. The days share the height of the tallest one as now, from what's really in them (`dayHeight` counts with the fixed heights: measure instead),
  without a jump when the week opens.
- **The page after cooking: a camera with a plus, a solid border, and a plain Skip** (owner, 2026-12-24: "is there a camera plus icon we could use here? Also I don't like the dotted border, go with solid. And do we have a tertiary button style? I want Skip in
  tertiary, no bg or border"). Picture: `prototypes/cook-schedule/finish.html` (now, then new). In `cook/finish.tsx`:
  - Lucide has no such icon, so it's a glyph of ours drawn its way, like `CalendarGlyph`: Lucide's camera with its top right corner open for the plus. Paths, on the 24 grid: `M13 4h-2.996a2 2 0 0 0-1.76 1.048l-.488.904A2 2 0 0 1 5.997 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6`,
    `M19 2v6M16 5h6`, and a circle at 12, 13 of 3. In the place for your photo (24), in the small one (16), and on "Add your photo".
  - Both places: `border-background-strong`, solid. No dashed or dotted borders anywhere in salt.
  - `Button variant="tertiary"`, new: no fill and no border, the label in `text`; pressed, the label goes to `text-muted`; disabled, `text-subtle` and still no fill. It feels like a secondary one. Under a main button it's `md` (48) and 4 below, since it has no edge of its own.
    For the way past a question: Skip here, Skip in a new recipe (`create/ask-recipe.tsx`), "Not now" after following (`creator/follow-flow.tsx`).

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
