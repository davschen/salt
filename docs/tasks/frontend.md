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

- **Swiping down in the preview closes it like dragging right does** (owner, 2026-12-23): the video comes loose, follows the finger and
  gets smaller, with the recipe page already in place behind it and the dark square where it goes. Not today's way, where the title
  part comes up from below as you pull. In `preview-screen.tsx` that's one drag instead of `right` and `down`: it starts to the right or
  down, `loose.x` never goes left, and letting go closes it by how far or how fast it went either way. The page and the bottom bar go
  back in place the moment it starts, still covered. The ‹ and Android's back stay as they are.
- **Monthly price: a few options and Custom** (owner, 2026-12-23), in `price-sheet.tsx`. My guess: $5, $8, $12 and Custom, in the same control
  as Free trial on that page. The keyboard stays away until Custom is picked, which shows today's "$ … a month" field below, ready to
  type in. A price that isn't one of the three opens on Custom with it filled in. "Whole dollars, from $1 to $100" only shows with
  Custom. Save stays.


## Next: hold the video, as on Instagram

**Built and tested, on the branch `hold-the-video`** (frontend, 2026-12-23). The planner's changes to the player are in: rebase onto them
and ship. The player no longer redraws as the time passes: read `clip.clock`, or add what you need to `redraw` (`docs/handoff.md`).

The owner, 2026-12-23. In the full-screen player: Home's feed, a recipe, and the preview of a new one. Not cook mode.

- **Hold anywhere: everything but the video fades away,** the back button, the shade at the bottom and the chapter bar included. Let go
  and it comes back.
- **Hold the middle: it freezes on that frame.** Let go and it plays on, or stays paused if it was paused.
- **Hold the left or right side: it plays at 2×** (`playbackRate`, pitch kept). The sides are the same fifths a tap uses for the chapter
  before and after. Let go: normal speed again, and paused again if it was. My guess: a small "2×" pill at the top while it lasts, in
  the look of the time pill on the step screen. It's the only thing that stays.
- Taps stay as they are: letting go after a hold is never also a tap, so it doesn't change chapter or pause.
- A hold starts after about 0.2 s without moving, with a light tap you can feel. A finger that moves before that is a swipe, as now. Once
  holding, moving the finger doesn't turn the page, go back or drag the preview.
- It works over the title and the step's words too. Buttons, the icons on the right and the chapter bar keep their own touches.
- At 2× the end of a free preview still brings up the paywall, and the step's words still change on time.
- **Done when** the owner has held the middle, both sides, and swiped right after.

## Then: Stripe's sign-up inside salt

(Backend, 2026-12-23) `payoutSession()` in `@/data` gives `{ secret, key }`, a new secret each time it's asked, or null: then `setUpPayouts()`
opens Stripe's page. It's null until the owner adds `STRIPE_PUBLISHABLE_KEY` in Supabase. After the sign-up closes, `setUpPayouts()`'s GET says
whether they're ready. A legal name isn't filled in: a creator's name here often isn't one.

The owner disliked Stripe's page on their phone (2026-12-23). Show Stripe's embedded sign-up in our app instead: `ConnectAccountOnboarding`
from `@stripe/stripe-react-native` (with `react-native-webview`; `npx expo install` picks the versions, and Expo Go has both).
Docs: https://docs.stripe.com/connect/get-started-connect-embedded-components?platform=react-native

- **Want:** from Set up payouts (Earnings, and the sheet on a new recipe) to done without leaving salt, looking like salt: our colours in light
  and dark, Inter for text, our corner sizes, pill buttons (its `appearance` and `customFonts`).
- Before it opens, one short screen of ours: what you'll need (name, address, date of birth, last four of your SSN, a bank account),
  that it takes a few minutes, and that Stripe keeps the details, not salt.
- When it closes, ask the server whether it's ready, and say so or what's still missing.
- One thing can't be ours: Stripe checks who you are in a small window of its own, with our name, icon and colour.
- If it doesn't load, open Stripe's page as now.
- Waiting for `payoutSession()` (`docs/tasks/backend.md`). Sandbox only.
- **Done when** the owner has gone through it once with Stripe's test details. If it still looks bad to them, that's worth knowing before
  building anything else.

