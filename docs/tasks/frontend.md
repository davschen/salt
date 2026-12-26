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

- **It's "Salt", with a capital S, everywhere but the logo** (owner, 2026-12-26). On the website: "A pinch for Salt, 10%". In the app: every sentence, title, question and message that names us ("Sign out of Salt?", "On Salt since …"), and what VoiceOver says. The ingredient stays lowercase, and so do addresses and names in the code. A look through both for what's left; tests that name it change along.
  `docs/design-system.md` and `docs/frontend-conventions.md` say the rule in one line.
- **Instagram in the front page's footer** (owner, 2026-12-26): the word "Instagram", to https://www.instagram.com/cookwithsaltapp/ (with "app" at the end; @cookwithsalt is somebody else's). First in the left column, over "San Francisco". TikTok comes when the owner has it.
- **Two "Write to us" on the front page, not three** (owner, 2026-12-26: "too many write to us CTAs"): at the top, and at the end of "It all stays yours". The one under the money goes, and the part closes up under it as if it had never been there. On a computer the same two.
- **The front page's cook mode is a third shorter** (owner, 2026-12-26: "let's do something about the really long cook mode section"). On a phone 390 wide the whole part goes from 1,230 high to about 880, so that the video, the words and the buttons are on the screen together, in Safari with its bars too.
  - **The ingredients are one quiet line under the step**, as in "Salt writes it down": "1 cup coarse sweet potato starch and 2 more". No list, no "Ingredients", no line above it. A step without any has nothing there.
  - The video is 272 high (was as high as it's wide), with the food still in the middle. Words 20 under it, buttons 20 under the longest step. The step's words are never more than three lines at 390, without orphans; the planner shortened the sample's marinade step in the database for that.
  - "Each step plays over and over / until they're ready for the next one." replaces the three lines under the header. The video's credit stays: its license asks for it.
  - On a computer: the same card and words, and the part as high as it needs, no more.
- **"It all stays yours": each icon in the middle of its two lines** (owner, 2026-12-26, with the tag circled: "should be centered"), not beside the first line. On a computer too, if the icon stands beside the words there.
- **The app's icon and opening screen: the wordmark on the dark mode background** (owner, 2026-12-26: "yes they should and remove the shaker. let's just do the wordmark"). `prototypes/icon/index.html`. The real drawing (`supabase/functions/_shared/wordmark.ts`), cream `#F4ECE0` on `#1A1613`, no shaker, no brown.
  - **Where it sits** (the owner dragged it there himself in Instagram's crop, then: "a bit too high"): the letters are in the middle from left to right and the cube hangs out to the right; from top to bottom a little above the middle. From the drawing's own middle that's 7.2% of its width to the right and 9% of its height up. Icon and opening screen both.
  - Icon: 70% of the tile wide. iOS (`assets/salt.icon`, with its dark and tinted looks), the plain `icon.png`, Android's three layers (small enough for the safe circle), the favicon, and the website's icon if it has one.
  - Opening screen: 150 wide, the same in light and dark mode, and no flash of another color before Home.
  - **The logo always has its period, the salt cube** (owner, 11:48: "logo should have the period always though"). So it's always the drawing, never "salt" typed in the serif: the front page's top left, the tops of Terms, Privacy and Help, a creator's page, the picture a link shows, and anywhere in the app that still types it. Backend does its emails.
  - **Centered doesn't look centered with this logo** (owner, same message). Wherever it stands in the middle of something, Home's top bar first of all, use the numbers above (`docs/design-system.md` has them). At a left edge, the s lines up with the text under it.
  - **Take the shaker out inside the app too** (owner, 11:21: "yes, ok"): the "Pick" badge gets the salt cube from the wordmark, in the shaker's place and about as heavy; the end of Home gets the wordmark, as big as the shaker was. Delete `src/features/home/mark.tsx` once nothing uses it.
  - `docs/design-system.md` (section 11, App icon, and wherever the claw mark is named) says all this.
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
- The words are as high as the longest step, with four ingredients at most and "and 8 more"; nothing scrolls inside.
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
