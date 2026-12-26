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

- **Signing in, and Profile when you're signed out** (owner, 23:51: "i can't sign in; it's always sign up", and Profile "needs to be designed better"; 23:57: "A; btw sign in pages should have no orphans"). `prototypes/welcome/signed-out.html`; the picture there is a stand-in.
  Two commits: signing in first, he's stuck on it now.
  - **One way in for everyone.** Today everyone gets "Join salt" and can't go on without a name. Nothing says "Join" or "Sign up" anymore.
    1. "What's your email?", "We'll email you a code. No password.", Continue.
    2. "Check your email", "We sent a code to …", the code, "Send a new code". It goes on by itself once the whole code is there (it has 8 digits now). Back changes the email. A wrong or old code says so under the field.
    3. "What should we call you?", "Shown on your comments and recipes. You can change it anytime.", Start cooking. Only for somebody who hasn't given a name yet, also if they closed the app here last time. Everybody else is in after the code.
  - **Profile, signed out: the food first.** A creator's video on top, fading into the page; "Pork belly biscuit · Maria's kitchen" small; "Cook with salt" in display; "Save recipes, plan your week, and post your own."; Continue with email, which opens step 1. Always dark, like the player.
    - The video (planner's guess): the first free recipe on Home, without sound, over and over; only while Profile is in front. Its cover while it loads, and instead of it with Reduce Motion on. A tap on it or on its name opens the recipe.
    - The same page, with ✕ and without the tabs, when somebody signed out taps Save, Follow and so on (`useSignedIn`, new recipe): there with the recipe they were on, if there was one. After signing in they're back where they were.
    - Leave out "By continuing you agree to…" until the Terms and Privacy pages are on cookwithsalt.com. It comes in then, before launch.
  - **No orphans on any of these**: never one word alone on a last line, titles and small text, on a small iPhone and with larger text too. Titles break by meaning: "Cook / with salt", "What should / we call you?". A second sentence starts its own line if both don't fit on one.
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

## Next: a creator's link

The owner, 2026-12-26 00:00: "yeah build it". `prototypes/link/index.html` (stand-in pictures), after backend's address for each creator (`docs/tasks/backend.md`).

1. **On your profile**, under your name: `cookwithsalt.com/maria` in a small pill. A tap copies it and says "Copied". Only once you've posted a recipe. The same link goes into Share profile, instead of the one that only opens the app.
2. **After your first recipe**, once: the drawer "Your page is live" (on one line), "Put this link in your bio. It opens your recipes, no app needed.", the link with Change beside it, Copy link, Share.
   - Change also sits in Edit profile. A taken or impossible address says so under the field while you type. After a change: "Your old link still works."
3. Others see the link on a creator's page in Share only, not as a pill.
4. **Hold 1 and 2 back until the page answers for that creator**: a link that leads nowhere is worse than none. To try it, the owner sees them on his own profile, and his page says "This page isn't here" until his test recipes are gone. Say so on the board.
5. Look over the web page backend serves (3 in the prototype): tokens, light and dark, a small iPhone, a computer, no orphans.
6. Sharing a recipe stays as it is. Its own page comes later.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
