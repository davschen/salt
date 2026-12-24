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

- **Comments in cook mode: the talk itself, and a subheading over every part** (owner, 2026-12-24: "the comments icon in cook mode is floating there on its lonesome, looks naked", then of the design "I like it except for the comment button, feels unbalanced. Don't
  want that thing to go full width though. I think that our step description, ingredients and now comments need subheadings", and "the ask about this step can be a tertiary button"). Picture: `prototypes/cook-schedule/comments.html`. In `cook/steps.tsx`:
  - **Three parts, each under a line in `label`, `text-muted`:** "Step 5 of 9" over the words (as now, it is their subheading), "Ingredients" over the ingredients, "Comments" (or "2 comments") over the talk. 18 between two parts, the content 4 to 8 under its
    line. A part with nothing in it isn't there, but Comments always is. The bubble beside "Step 5 of 9" goes. "Next" and "While you wait" have the same line already and come after them.
  - **On the comments' line, right:** "Ask about this step", tertiary, `label` size, its edge on the ingredients' amounts, 44 to tap. It opens the step's comments with the field ready. On your own recipe "Add a tip". Not there for someone who can't write (a paid
    recipe, not subscribed).
  - **Under it, when there are any, one card:** `surface` with its subtle border, radius 16, 12 inside; the avatar (28), "Dana answered" / "Mina asked" (it has a question mark) / just the name in `caption` `text-subtle`, and the words in `body`, two lines at most. The
    creator's newest answer first, else the newest comment. A tap opens the step's comments there. Nothing else in the corner: the line has the count.
  - **Locked** (the creator's answer, not subscribed): no blur any more. The owner chose "the first words, then a fade": the answer's real first words (backend sends them, `docs/tasks/backend.md`), on one line, full for the first third of their width and gone at
    its end, and "Subscribe" (`secondary`, 32 high) at the right of the card. No first words (a short answer): "Subscribe to read it" stands there, in `text-muted`. It fades in the text itself, so it's right on the card, on the sheet, light and dark.
  - **Your own recipe:** the newest question you haven't answered, with "Answer" (`secondary`, 32 high) at the right: the sheet, replying to it.
  - It scrolls with the words when it doesn't fit; the fade over the buttons shows there's more. A new comment comes in without moving what you're reading.
  `Button` may need a height of 32 for the two in the card: add no new size, use `height`. Tests: nobody yet, a question, the creator's answer, locked, your own.
- **A locked answer in the comments sheet, the same way** (owner, 2026-12-24: the blur "looks a little janky", then "I like B. Can I see it in the full comments list"). Picture: `prototypes/cook-schedule/comments-list.html`. In `lib/comments-sheet.tsx`: "Dana answered",
  the first words fading out on one line, and where the others have "Reply", "Subscribe to read it" in the same `label`, but in `text`. The `Button` and `BLURRED` go: a sheet can have several of these. A tap on the words does the same as the line. Without first
  words only the line.
  And as drawn there (planner's guess): the field, or "Subscribers can ask and answer about a step", stands at the bottom of the sheet, over the keyboard when it's up, and the comments scroll behind it. Now it comes after the last comment.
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
