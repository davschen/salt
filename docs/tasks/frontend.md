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

- **"Add ingredient" (new recipe, in each step):** the plus goes on the right-hand side of the row, lined up with
  the right edge of the amounts above it. The words stay on the left. (`AddIngredient` in `ingredient-row.tsx`.)

## 2. Edit a posted recipe

Today only the title and description of a posted recipe can be changed. The owner is about to get eight
recipes on their account exactly as Salt split them, and wants to feel what fixing them is like.

- **⋯ on your own recipe → Edit** opens the same screen as a new recipe, filled in: title, description,
  serves, who can cook it, and every step with its words, ingredients, amounts, timer and start, merge
  and split. Reuse that screen; don't build a second one.
- **Save** takes the place of Publish. Closing with changes asks "Save your changes?": Save, Discard, Keep
  editing.
- **Only your own,** and no special case for the owner's account: the eight recipes are simply theirs.
- **Saving and loading are in** (backend, 2026-12-23), sample data too. In `create/edit-post.ts`:
  `editPost(recipe)` fills the draft store and brings pictures from Mux into `seen`; `postChanged()` is for
  "Save your changes?"; `savedPost(estimates)` is what to give `useSaveRecipe()` from `@/data`. The store's
  `postId` says you're editing. `closeDraft` never keeps a posted recipe as a draft. An ingredient can now have
  `guess: true` after posting. After a split, Salt goes by the pictures only: the sound isn't on the phone.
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
