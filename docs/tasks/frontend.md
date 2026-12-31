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

- **No page is cut off hard at the top: it scrolls up to the top of the phone and goes into a soft blur under the clock** (owner, 2026-12-30, 19:19: "every single page, should not have a hard cutoff at the top. We should implement that gradient that blurs at the top for all pages … so that the time is still visible … unless of course there is an intentional sticky header").
  - **The creator's page first.** Its empty bar goes. The page scrolls under Back and ⋯, which float where they are now, up to the phone's edge. The same when it slides over a video (`over`), where the page starts under its own bar today. At rest nothing moves: the photo stands where it does now.
  - **The blur:** strongest at the phone's edge, nothing at its lower end, never a line. With it goes the page's own `background`, thinning out the same way, so the clock can be read over any picture, in light and dark. As tall as the clock's strip and about 24 more; with buttons or a title floating there, to a little below them. At rest, with nothing under it, you don't see it.
  - **iOS 26 has this built in** (`scrollEdgeEffects: { top: 'soft' }` on the stack's screens, with `headerTransparent`). Use it if it looks right and works on the pages without a header. Otherwise one piece of ours in `@/ui`, the same on every page. Below iOS 26: ours, or only the fade in the page's colour if a blur that thins out needs something Expo Go doesn't have. No second look on the same phone.
  - **Everywhere:** Profile, every pushed page (search, notifications, subscriptions, earnings, payouts, subscribers, blocked, reports, import, help and the rest), and New recipe's pages that scroll. Where a page has a title in its bar, the title and the buttons stay, floating; only the solid plate behind them goes (planner's guess).
  - **Home:** its bar still hides and comes back as it does. The solid strip behind the clock becomes the blur, and so does the bar's own plate and line (planner's guess).
  - **Stays as it is:** Calendar's title and days (they're meant to stand still, with their line), cook mode, anything on a full-screen video, sheets, and pages that don't scroll.
  - Look out for: the first thing on each page not starting under the bar, pull to refresh, tapping the clock to go to the top, the search field, error lines at the top of a page, Reduce Transparency (then a plain fade), and scrolling as smooth as today on Home's videos.
  - Pictures from the simulator, light and dark, at rest and scrolled with a bright and a dark picture under the clock: creator's page (both ways in), Profile, Home, Search, Earnings. Then `docs/design-system.md`: this is the rule for every new page.


- **Then try payouts and a payment on the iPhone simulator, so that he doesn't have to** (owner, 10:40: "test payments in expo yourself and tell me when it works"). Sandbox only, Stripe's own test details and test card.
  **He said yes to two test people in salt** (11:08): one creator and one subscriber, made for this and deleted afterwards. Start the run now, beside the planned start: it waits for Macs anyway.
  - Only these two, named so that anyone sees what they are ("Test creator", "Test subscriber"), with one paid recipe from a sample video. Never the owner's account or anyone else's.
  - How they sign in on the simulator is yours, with the least that works. No password, code or key in the repo, a log or a picture: it's public. If backend has to do a part, or something refuses, say so on the board and don't
    go round it.
  - Afterwards everything goes: both people, the recipe, whatever let them in, and in the sandbox their Stripe account, customer and subscription. The planner's own test customer too (`cus_VsMIx0KW0gvZ4k`).
  1. The creator sets up payouts in the app: "Test (OAuth)" to the end, and once more from the start with "Test (Non-OAuth)". Done when Earnings says payouts are set up.
  2. The subscriber opens a paid recipe, subscribes with the test card, comes back to salt, and the whole video plays. The creator sees them in Earnings.
  3. In Stripe: what the creator got is what `creatorGets` says.
  Then tell the planner on the board, with a picture of each step.

## Next: what people see when a payment goes wrong

The owner, 2026-12-26: "i want payments to be bulletproof". Backend builds the rest (`docs/tasks/backend.md`, "payments that can't go wrong"; `docs/going-live.md` has every case). Yours, with sample data first, each looked at in light and dark. Existing components only. The words are the planner's guess.

1. ~~The card was declined~~ Built 2026-12-26.
2. ~~Coming back from paying~~ and 3. ~~Closed for a moment~~ Built 2026-12-26 (`docs/handoff.md`).
4. ~~A creator with subscribers who leaves~~ Built 2026-12-26.
5. ~~A creator changes their bank~~ Built 2026-12-26.
6. ~~Earnings: money that went back~~ Built 2026-12-26.

7. ~~Changed their mind after cancelling~~ Built 2026-12-27.

8. ~~Declined when the free trial ended~~ Built 2026-12-27.

## Now: creators' web pages that work

The owner, 2026-12-27, 20:47: "Make creator web pages functional." Backend does the pages (`docs/tasks/backend.md`, same title); wait for each part, it says so in the handoff.

1 to 3 ("Your page" opens it, everybody has it, who paid on the web lands on that creator) are built, 2026-12-27.

4. **Look the pages over:** done in Chrome 2026-12-27 (`docs/handoff.md`). Safari's engine too. Left: Instagram's own browser, if you can.

## Handed over 2026-12-26: the front page's craft

It's live at cookwithsalt.com. You own how it looks and moves: hold it beside the app's cook mode and fix what differs, in backend's file (`supabase/functions/_shared/front.ts`), saying so in the commit. It goes on the owner's board only after you'd put your name on it. What it has to be: next step feels instant; video, bars, words and ingredients change as one, with `Swap`'s motion; nothing jumps; it feels like the app under a thumb; sizes and colors are the design system's; looked at in Safari and Chrome, 320 to 1728 wide, light and dark.

How it stands, and what to look at (backend):
- Every step is a clip of its own that loops (`web/steps`, `COOK` in `front.ts`); the next one is made ready while this one plays. The sample is silent, so it has no sound button.
- Side by side with the app's step (393 wide): same corners, sizes, bars, badges, words and buttons.
- The words are as high as the longest step, with the ingredients in one line; nothing scrolls inside.
- The picture is 1.5 times closer in than the video, from the bottom, to keep its Chinese captions and logo out. It costs some sharpness, until there's a video of the owner's.
- Guessed: the step it opens on (the third), and "They cook along with you" next to the words on a tablet (under them, 440 wide).
- To look at it on a Mac or an iPhone: the branch `try/front-safari` (Safari's engine at every width, and the simulator), `try/front-live` (Chrome on the live page). Results on `ci/front-*`.

## For Apple: what has to be in the app

Backend prepares the rest (`docs/tasks/backend.md`, "everything ready for Apple"). Yours, after the front page and the payment run:

1. ~~Settings: Terms, Privacy, Help~~ Built 2026-12-26: each row shows by itself once its page is in `OPEN` (`_shared/text-page.ts`).
2. **Pictures for the App Store.** The run is there (`[store-pictures]` in a commit message, about 30 minutes, no Expo build used; results on `ci/store-pictures`): Home, a recipe, cook mode, the week, a creator's page at 1320 by 2868. **The sample has no food in it, only gray**, so real pictures wait for real recipes, and the words from the planner.
3. ~~Read the reviewer's way through once~~ Done 2026-12-26 in the code, not tapped through on a phone (`docs/handoff.md`).

## For Apple: ask before a video is read (owner, 2026-12-26)

Salt finds the steps by sending pictures, speech and pasted text to an AI company. Apple wants a yes from the person first and rejects apps that don't ask. **Once per person**, on the first new recipe, over "Got the recipe written down?" and before anything is sent: our normal sheet.

- Title: "Salt reads your video"
- Text: "To find the steps, Salt sends still pictures, what's said and any recipe you paste to Together AI, a company in the US. It's used for your recipe and nothing else."
- Buttons: "OK, find the steps" (primary) and "Write it myself" (secondary).

The owner has a picture of it and approves every word; if he changes one, the planner changes it here. "Write it myself" goes to the overview with the video and one empty step, and asks again on the next recipe. So does pulling the sheet away. If any reading starts earlier than that today, it waits for the yes. Backend saves the yes and refuses without it (`docs/tasks/backend.md`); people who already have the app see it once too.

Backend's part is in (2026-12-26): `aiYes` on `useMe` says whether they did, `sayAIYes()` keeps it (it throws if it couldn't be saved: then nothing may be sent), and an `AskFirst` error means the server refused. **In the commit that puts the question in the app, set `ASK_FIRST` to true in `supabase/functions/_shared/limits.ts`.** An older app then says "We couldn't finish this one. Write it below…".  The words name Together AI, so it goes live together with that move.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
