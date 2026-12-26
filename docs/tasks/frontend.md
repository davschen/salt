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

**From the planner's bug scan, 2026-12-26 (owner: "scan for bugs and fix them"). First of all, in this order.** Backend has the slow messages after saving, and new recipes on a weak connection.

- **Dead ends: an empty screen with no way out.** `/recipe/nope`, `/cook/nope`, `/creator/nobody` (gray rows forever) and `/subscribe/nobody`, also after 20 seconds. It happens when you tap a notification, a link or a planned recipe that was deleted or taken down, and with **no connection** for anything that isn't on the phone yet.
  - Always the way back that screen has (the X or the back button), from the first moment, also while it loads.
  - Gone: "This recipe isn't here anymore" (or "This page isn't here anymore"), with "Go to Home". No connection: "No connection" with "Try again". The app's own way of saying that things didn't load, not a new design; dark over video as the player is.
  - A planned recipe that's gone leaves the calendar and the Continue bar by itself.
- **A wrong link shows Expo's own page** ("Unmatched Route", with a sitemap). Ours instead: `+not-found.tsx`, the same page as above.
- **The subscribe page with one or two recipes:** one picture hangs alone at the top left. With fewer than three, leave the pictures out (planner's guess).
- **The visual tests don't run by themselves and fell behind.** `npm run test:e2e`: these fail in light and dark only because the app moved on: `create.spec.ts:155` and `layer.spec.ts:59` ("Your page is live" is in the way), `tabs.spec.ts:44` ($5 is $7 now). `safety.spec.ts:29` is the real bug that backend fixes. `budget.spec.ts`: the web version isn't what people get, so drop the size test, and set the one for dependencies to what there is (50).
  Then let GitHub run them on every push that changes `src/`, light only, next to `check`, with the result on `ci/check-log` like the others. A red one counts like a red check.
- **The front page, two small ones:** cook mode opens on step 3, an empty glass bowl. Open on step 4, where there's food (planner's guess). And the big logo in the footer starts at 12 while the text over it starts at 20: the s lines up with the text.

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
- The words are as high as the longest step, with the ingredients in one line; nothing scrolls inside.
- The picture is 1.5 times closer in than the video, from the bottom, to keep its Chinese captions and logo out. It costs some sharpness, until there's a video of the owner's.
- Guessed: the step it opens on (the third), and "They cook along with you" next to the words on a tablet (under them, 440 wide).
- To look at it on a Mac or an iPhone: the branch `try/front-safari` (Safari's engine at every width, and the simulator), `try/front-live` (Chrome on the live page). Results on `ci/front-*`.

## For Apple: what has to be in the app

Backend prepares the rest (`docs/tasks/backend.md`, "everything ready for Apple"). Yours, after the front page and the payment run:

1. ~~Settings: Terms, Privacy, Help~~ Built 2026-12-26: each row shows by itself once its page is in `OPEN` (`_shared/text-page.ts`).
2. **Pictures for the App Store, made by the simulator run**, never by hand: Home, a recipe, cook mode, the week, a creator's page. The sizes Apple asks for now. With the sample's food until there are real recipes; the words on top come from the planner.
3. **Read the reviewer's way through once:** sign in, watch, subscribe, cook, report, block, delete the account. Anything that looks unfinished or says "coming soon" goes on the board.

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

## For the App Store: a creator's link opens the app (from backend, 2026-12-26)

`https://cookwithsalt.com/maria` will open the app once there is one (`associatedDomains` in `app.json`; the site's half is there). The app has no page for that address yet: `src/app/+native-intent.tsx` can turn it into that creator's page, by `profiles.link`. Nobody there: Home, with a short word. It can't be tried in Expo Go. The app's id is `com.cookwithsalt.app` now, in `.maestro/screens.yaml` too.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
