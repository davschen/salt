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

- **Nothing scrolls inside the front page's cook mode** (owner, 2026-12-26: "no scrolling inside of website homepage cook mode"). `.words` in `supabase/functions/_shared/front.ts` has its own scrolling and a fade now; both go. It's as high as its longest step, so nothing under it moves. One of the sample's steps has 12 ingredients:
  show the first four and under them "and 8 more", quiet, nothing to tap (planner's guess). Words are never cut. It's fine if the buttons are below the fold on a small phone.
- **"You film it. Salt writes it down." moves** (owner, 2026-12-26: "think of a way to make it distinct from cook mode", then "oh fantastic" on the film of it). `prototypes/website/writes.html` is the thing itself: `render(t)` draws any moment, so times and curves are all in there. In `supabase/functions/_shared/front.ts`.
  - Cook mode is what you tap; here you watch salt work. It starts as one uncut strip, dimmed, over empty rows. A playhead with the time runs across in 5.2 seconds. At each cut the cream line drops in and the pieces come apart, rounded; that step's row types itself out, then its ingredients and timer under it, small. At the
    end the playhead fades and everything stands still.
  - Plays once, when the strip is well in view, and again with a tap on it. Reduce Motion, or no script: the finished version. A screen reader gets the finished steps, not the typing. Nothing in the page moves while it types.
  - The sample's real steps, cuts, times, ingredients and timers; a step without ingredients or a timer has no small line. With more than five steps: the strip has all its cuts, the rows are the first five.
  - At rest: each step its own piece, as wide as it lasts (never under 16), radius 8, pictures from that step; one cream line in every gap, 2 wide, 5 from the pieces, 6 taller at both ends. No borders.
  - Words: "Post a cooking video you already have. / You check what Salt wrote, and it's a recipe."
- **The front page's end: "It all stays yours", and a footer** (owner, 2026-12-26, about the four short lines: "this section should get its own header and icons per bullet. should get a dark bg. and we should get a footer too"). `prototypes/website/end.html` has it with sizes, words and icons (lucide: tag, chef-hat, users, camera).
  - Header "It all / stays yours". Four lines, icon left at 24, no lines between them: "Your price" From $1 a month. Change it anytime. "Your recipes" Post them anywhere else too. "Your subscribers" Take the list with you if you ever leave. "Your fans' photos" See who cooked it, and how it came out. Then "Write to us". No orphans.
  - The footer, in the same dark: the email, then links in two columns, then our wordmark as wide as the page (use the real wordmark's drawing, not type). **Only links that work:** today that's the email and "San Francisco". Help, Terms and Privacy come by themselves when backend opens those pages; Instagram and TikTok when the planner gives you the addresses.
  - On a computer: the four lines beside each other, the footer in one row over the wordmark.
- **The front page's order** (replaces the one where dark parts never touch): the top, cook mode (dark), "Makes $1,437.50" (light) with "Write to us" under it, then everything after it is dark, in light mode too: "You film it", a full-width line, "It all stays yours", the footer. On a computer the money stays at the top, so everything under the top is dark, with a full-width line between parts (planner's guess).
- **Monthly price: $5, $7, $10, Custom** (`price-sheet.tsx`; was $5, $8, $12), and $7 where nothing is known yet (`earnings-screen.tsx`). The owner, 2026-12-26: "let's make the starting suggestion 7"; the $10 is the planner's guess. Backend changes what a new person starts with. A price somebody already has stays, and shows
  under Custom if it isn't one of the three.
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

## When creators' pages are on the web

Set `OPEN` in `src/lib/link.ts` to true together with `private.page_open`: then everybody sees their link, not only the owner. A creator's page in the app has no Share yet; when it gets one, their link goes there.

## Handed over 2026-12-26: the front page's craft

It's live at cookwithsalt.com. You own how it looks and moves: hold it beside the app's cook mode and fix what differs, in backend's file (`supabase/functions/_shared/front.ts`), saying so in the commit. It goes on the owner's board only after you'd put your name on it. What it has to be: next step feels instant; video, bars, words and ingredients change as one, with `Swap`'s motion; nothing jumps; it feels like the app under a thumb; sizes and colors are the design system's; looked at in Safari and Chrome, 320 to 1728 wide, light and dark.

How it stands, and what to look at (backend):
- Every step is a clip of its own that loops (`web/steps`, `COOK` in `front.ts`); the next one is made ready while this one plays. The sample is silent, so it has no sound button.
- Side by side with the app's step (393 wide): same corners, sizes, bars, badges, words and buttons.
- **The words have one height and scroll inside**, as in the app (260 to 340, by the screen), and don't take the longest step's height: the first step has twelve ingredients, which would leave most of a phone empty under the others. A short step still leaves some room over the buttons.
- The picture is 1.5 times closer in than the video, from the bottom, to keep its Chinese captions and logo out. It costs some sharpness, until there's a video of the owner's.
- Guessed: the step it opens on (the third), and "They cook along with you" next to the words on a tablet (under them, 440 wide).
- To look at it on a Mac or an iPhone: the branch `try/front-safari` (Safari's engine at every width, and the simulator), `try/front-live` (Chrome on the live page). Results on `ci/front-*`.

## For Apple: what has to be in the app

Backend prepares the rest (`docs/tasks/backend.md`, "everything ready for Apple"). Yours, after the front page and the payment run:

1. **Settings: Terms, Privacy, Help.** Three rows at the end of Profile's settings that open the pages at cookwithsalt.com. They stay hidden until those pages are open. Apple looks for them.
2. **Pictures for the App Store, made by the simulator run**, never by hand: Home, a recipe, cook mode, the week, a creator's page. The sizes Apple asks for now. With the sample's food until there are real recipes; the words on top come from the planner.
3. **Read the reviewer's way through once:** sign in, watch, subscribe, cook, report, block, delete the account. Anything that looks unfinished or says "coming soon" goes on the board.

## For Apple: ask before a video is read (owner, 2026-12-26)

Salt finds the steps by sending pictures, speech and pasted text to an AI company. Apple wants a yes from the person first and rejects apps that don't ask. **Once per person**, on the first new recipe, over "Got the recipe written down?" and before anything is sent: our normal sheet.

- Title: "Salt reads your video"
- Text: "To find the steps, Salt sends still pictures, what's said and any recipe you paste to Together AI, a company in the US. It's used for your recipe and nothing else."
- Buttons: "OK, find the steps" (primary) and "Write it myself" (secondary).

The owner has a picture of it and approves every word; if he changes one, the planner changes it here. "Write it myself" goes to the overview with the video and one empty step, and asks again on the next recipe. So does pulling the sheet away. If any reading starts earlier than that today, it waits for the yes. Backend saves the yes and refuses without it (`docs/tasks/backend.md`); people who already have the app see it once too.

Build it after backend's part is in. The words name Together AI, so it goes live together with that move.

**Payouts are monthly now** (built; the date is `nextPayout` on `useMe`, "2027-01-01", after `checkPayouts`; null: say nothing): Earnings says when the next one is, as a date, and nothing says "every business day".

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## For the App Store: a creator's link opens the app (from backend, 2026-12-26)

`https://cookwithsalt.com/maria` will open the app once there is one (`associatedDomains` in `app.json`; the site's half is there). The app has no page for that address yet: `src/app/+native-intent.tsx` can turn it into that creator's page, by `profiles.link`. Nobody there: Home, with a short word. It can't be tried in Expo Go. The app's id is `com.cookwithsalt.app` now, in `.maestro/screens.yaml` too.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
