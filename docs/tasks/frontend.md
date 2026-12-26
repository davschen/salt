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

- **Wait with this one: the planner is showing him a moving version** (08:35). Go on with the rest of the page.
- **The front page's strip of pictures** (owner, 2026-12-26: "it should still have the line, and the bg should be dark", then picked 3 of three pictures): `prototypes/website/cook.html`, `.strip` in `supabase/functions/_shared/front.ts`.
  - The whole part "You film it. Salt writes it down." is dark, in light mode too, edge to edge, straight on from cook mode: one dark stretch with nothing between them. The money after it is back on the page's own color.
  - Each step is its own piece, as wide as it lasts (never under 16), with the step pictures' radius (8) and pictures from that step. In every gap one cream line (`action` of the dark set), 2 wide, 5 from the pieces, 6 taller than them at both ends, round ends. No borders. The strip keeps to the page's margins.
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
- Two videos take turns (`COOK` in `front.ts`): one plays, the other waits at the next step's first picture. Back isn't prepared: it shows the step's still at once and the video a moment later.
- Side by side with the app's step (393 wide): same corners, sizes, bars, badges, words and buttons.
- **The words have one height and scroll inside**, as in the app (260 to 340, by the screen), and don't take the longest step's height: the first step has twelve ingredients, which would leave most of a phone empty under the others. A short step still leaves some room over the buttons.
- The picture is 1.5 times closer in than the video, from the bottom, to keep its Chinese captions and logo out. It costs some sharpness, until there's a video of the owner's.
- Guessed: the step it opens on (the third), and "They cook along with you" next to the words on a tablet (under them, 440 wide).
- To look at it on a Mac or an iPhone: the branch `try/front-safari` (Safari's engine at every width, and the simulator), `try/front-live` (Chrome on the live page). Results on `ci/front-*`.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
