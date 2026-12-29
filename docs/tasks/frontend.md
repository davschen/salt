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

- **First: Home is one feed, and its bar gets out of the way** (owner, 2026-12-29, 2:27 New York: "screw salt picks. and new picks… they're all salt picks because i'm reaching out to the creators myself. so remove both headers. and make the homepage one where scrolling down hides the header but scrolling up shows it"). This replaces the smoother "Salt picks" title, which is off. All of it is yours, the few lines in `src/data` too, so nobody waits; tell backend.
  1. **One list, newest first, no heads.** The first card's video starts right under the bar. "Salt picks" and "New on Salt" go, with `section-heads.tsx`, the big cube and the banners, and so does the "Pick" badge on cards: they're all picks. `getFeed` asks for one list without `pick`, page by page as now, in `remote.ts` and `recipes.ts`; `Feed.picks` goes everywhere (`welcome.tsx`, `recipe-feed.tsx`, tests). What you're posting still comes first. The database keeps its column and Search its order: no migration.
  2. **The bar (+, logo, bell, search) hides as you scroll down and comes back as soon as you scroll up,** from anywhere in the feed.
     - It moves with the finger, point for point, at the feed's own speed, and never on a clock while you scroll. That's why a hard flick looks as good as a slow one; the old title's jerk is what he was unhappy with. On the UI thread: hidden = clamp(hidden + how far it scrolled, 0, the bar's height).
     - The bounce at the top and the bottom doesn't count. Stopped halfway: it goes to the nearer end in 200 ms; within a bar's height of the top it always opens.
     - The strip behind the clock stays, in the page's color, and the bar slides away under it: the clock never sits on a video.
     - The feed keeps the bar's height as room on top, so no card moves when the bar does. The bar at the bottom stays where it is.
     - Open: at the top, while loading, when you come back to Home from another tab, after posting, and always with VoiceOver. Hidden, its buttons can't be tapped or read out. Reduce Motion: it still goes with the finger, and settles at once.
     - Jumping to a post you just made still puts its top right under the bar. Which video plays and which one you hear counts only what isn't under the bar.
  3. The tests, e2e and Maestro flows that wait for "Salt picks" wait for a card instead. Take the cube's lines out of `docs/design-system.md` where they no longer hold, and "Home: the salt cube over Salt picks" off the board.
  - Look at it on the smallest and largest iPhone, light and dark: a slow drag, a hard flick, turning round halfway, the bounce at both ends.
- **A missed start: the bar opens the calendar's drawer, not cook mode** (owner, 2026-12-29, 2:32 New York: "home bar saying reschedule should pull up the calendar plus drawer right away and not even show cook mode").
  - Only when it says "You missed the start". A tap opens the drawer (`openDrawer`) over the page you're on, for the entry that was missed (`missedEntry` in `lib/cook-schedule.ts`). No cook mode under it and no flight out of the bar.
  - **The bar stays as it is,** words and arrow, and so does the drawer: the planner's ideas of the word "Reschedule" on the bar and a "Move to Anytime" in the drawer were turned down ("they wanted to cook it and just forgot to… they should reschedule to a certain day").
  - Closed without a new day: the bar is still there, until that day is over, as now. With one: the bar goes, or says when to start if that's soon, and a tap on that opens cook mode as before.
  - **The same from the notification** (he said yes): somebody taps "Time to start" once it's too late, and the app opens with this drawer, not in cook mode. Also when the tap is what opens the app: wait until the calendar and the starts are read. Still in time, or a timer's notification: cook mode, as now.
  - Cook mode opened from the recipe or the calendar keeps "Start now" and "Reschedule" for a missed start.
  - Tests: the bar and the notification, each missed and in time; the drawer over Home, Calendar and Profile; closing it; today picked, with the earliest time it offers.
- **Say it when the connection is weak** (owner, 2026-12-29, 2:46 New York: yes to these words, after a demo that kept his friends waiting). After the two above. Backend makes the store that knows (`docs/tasks/backend.md`, "a new recipe works on a weak connection"): agree on its shape with them, and start on sample data.
  - **Slow, but moving:** "Slow connection. 40% sent". The number is real and never goes back.
  - **Nothing moved for 10 seconds:** "Weak connection. Trying again".
  - **Nothing for 45 seconds:** "Your connection is too weak right now. Your recipe is saved." with Try again, which carries on from where it was. Say "saved" only when it is.
  - Where: while the steps are being made, in `Working`'s two lines, in place of "Still going. Longer videos take a bit more time." (that one stays for a good connection and a long video). After posting, on the card on Home: the same words, the bar standing still, not red and not "Upload failed".
  - It goes on by itself when the signal is back, and then the words just go: no toast. A line stays at least 2 seconds, so that a connection that comes and goes doesn't flicker. No connection at all keeps "You're offline", as now.
  - They can always leave: close it, and it's in the drafts; or write the steps themselves, as when Salt can't.
  - **Mux is full** (`full`): "Salt can't take new videos right now. Your recipe is saved." and no Try again (planner's words, his to change). It can happen: 8 of 10 places are taken and the card comes later.
  - A screen reader hears each change once. Look at every state on the smallest iPhone, light and dark, at the largest text size, and without orphans.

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
