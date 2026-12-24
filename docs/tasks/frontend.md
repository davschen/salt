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

- **A notification about a step's comment opens that step and its comments** (owner, 2026-12-24: "comments on a post go to the creator's notifications for them to go directly to that step and its comments, right?"). Not yet: the bell and the phone say the step
  ("Mina asked about step 5 of ..."), but a tap opens all of the recipe's comments (`openNews`, `useCommentsFlow.show(recipeId, commentId)`), over whatever page you were on. It should open the recipe's video at that comment's moment, standing still, with "2 comments
  on step 5" up over it, that comment pointed out and in view. Closing the sheet leaves you at that step; back goes to where you were. The same for a reply to you, from the bell and from the lock screen, also with the app closed. A comment without a step opens
  the recipe with all its comments. If the comment or the recipe is gone, say so in a toast. Don't open cook mode for it: that would start a cook. Tests for each.

## Next: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

Built 2026-12-24 and better, not done: the owner's 25 quick flips that evening (about 0.4 s apart, 220 ms each) had 11 with a stall over 25 ms, the worst 99, 83, 74 and 57. What's left is most likely pages mounting two at a
time in every second flip (`middleFor`): one at a time, or only their picture until you stand still. Done when a quick row of ten has none over 25 ms. Then `swipe-watch.ts` goes. The owner calls it fine as it is.
