# Frontend builder: tasks

Every screen and how it looks and feels. Do them in order, one at a time. How two builders share one branch
is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`: add your own line there
first. Take a task out when it's done and its result is in `docs/handoff.md`.

For the new-recipe screen, what the owner said since (`docs/handoff.md`, session log) wins over
`prototypes/recipe-overview/`.

## 1. Credit on free-licensed videos

- The licence requires a visible credit, and the app loads `credit` but shows it nowhere. Show it by the
  creator's name in the player, small and quiet, only when there is one, and make it a link when it has
  one. It's needed before the eight new demo videos (`docs/tasks/backend.md` Task 3) go in.

## 2. Edit a posted recipe

Today only the title and description of a posted recipe can be changed. The owner is about to get eight
recipes on their account exactly as Salt split them, and wants to feel what fixing them is like.

- **⋯ on your own recipe → Edit** opens the same screen as a new recipe, filled in: title, description,
  serves, who can cook it, and every step with its words, ingredients, amounts, timer and start, merge
  and split. Reuse that screen; don't build a second one.
- **Save** takes the place of Publish. Closing with changes asks "Save your changes?": Save, Discard, Keep
  editing.
- **Only your own,** and no special case for the owner's account: the eight recipes are simply theirs.
- Saving and loading are the backend builder's Task 1, in `src/data` and the draft store. Work on sample
  data until they're in.
- The video is already on Mux, so thumbnails, the drag bar and the looping step play from there, not from a
  file on the phone. Moving a start should still follow the finger.
- Salt doesn't split it again. After a merge or a split it writes the step again, as it does now.
- Guessed amounts are still marked and can be checked. Saving with unchecked ones asks as Publish does.
- Paste recipe isn't offered here for now.

## 3. Reporting and blocking

- Apple requires both for apps where people post. Report a recipe, comment or person with a reason; block a
  person so you no longer see each other; and somewhere the owner can see reports and take a post down.
- There's no design. Show the owner a quick mock first.

## 4. Home past 60 recipes

- Home loads the newest 60 and stops. Load more as people scroll. The same for a creator's page and search.
  The pages come from the backend builder (their Task 8).
