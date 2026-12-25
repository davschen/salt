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

- **Setting up payouts: tapping a test bank gives an error and nothing opens** (owner, 2026-12-25 10:40; he tried "Test (OAuth)" at 1:45 am, and his sandbox account has no bank yet).
  - Cause, read in the code and not seen: a bank opens in Stripe's native sheet. Its page sends `openFinancialConnections`, the library calls `collectBankAccountToken`, and `ios/StripeSdkImpl.swift` answers
    "Stripe has not been initialized" while there's no publishable key. `loadConnectAndInitialize` doesn't set one natively, and nothing in salt calls `initStripe`. So every bank fails, not only that one.
  - Fix: `await initStripe({ publishableKey: session.key, ... })` before Stripe's sign-up shows, and before the payouts page (a bank is changed there). `urlScheme` is for banks that hand over to their own app:
    `salt` in our own build; Expo Go doesn't have that scheme, so nothing there.
  - Nothing of it reached `client_logs`: the page swallows it. If the library lets you hear it, log it (area `payouts`), without anything they typed.
  - It goes out as soon as `npm run check` is fine; the simulator comes beside it, below.
- **Then try payouts and a payment on the iPhone simulator, so that he doesn't have to** (owner, 10:40: "test payments in expo yourself and tell me when it works"). Sandbox only, Stripe's own test details and test card.
  **Waits for his yes to two test people in salt** (a creator and a subscriber, made for this and deleted afterwards). The planner says when; the fix above doesn't wait.
  1. The creator sets up payouts in the app: "Test (OAuth)" to the end, and once more from the start with "Test (Non-OAuth)". Done when Earnings says payouts are set up.
  2. The subscriber opens a paid recipe, subscribes with the test card, comes back to salt, and the whole video plays. The creator sees them in Earnings.
  3. In Stripe: what the creator got is what `creatorGets` says.
  Then tell the planner on the board, with a picture of each step.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
