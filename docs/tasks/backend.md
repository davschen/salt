# Backend builder: tasks

Everything without a look: the server, the data layer, and what turns a video into steps and ingredients.
Do them in order, one at a time; finish what you're in the middle of first. How two builders share one
branch is in `AGENTS.md` ("Two builders"), and who owns which files is in `docs/claims.md`. Take a task out
when it's done and its result is in `docs/handoff.md`.
Starting or finishing one? Update `builders/backend` on the owner's board first (`CLAUDE.md`).

**Quality decides.** Speed and cost only break ties (owner, 2026-12-23).

## Small fixes

Quick things from the owner. Look here every time you fetch, not only between tasks: do them with your next
commit, then take the line out.

- **The cuts on the front page's strip of pictures have a light border** (owner, 2026-12-26: "cut line borders should be light"): a dark line in a cream border, in light and dark mode alike, 6 wide with a border of 1.5 (`.strip i` in `front.ts`; it's a cream line in a dark border now). `prototypes/website/cook.html` has it.
- **You're in the middle of the front page: it has a craft list now**, at the end of that task. Read it before you go on.

## Next: the front page shows why it's salt

The owner, 2026-12-26: "homepage needs more of salt's product experience. users have to be convinced about why salt, not just any other platform", then "send" on `prototypes/website/cook.html` (one page, cut in two; the pictures there are stand-ins). Words as they are there. In this order:

1. **The top**: the headline stays, and under it "Fans subscribe to cook along with you, step by step, inside your own videos."
2. **"They cook along with you"**, dark in light mode too: cook mode itself, working, not a picture of it. The step plays over and over; Back and Next step change the video, the bars, the words and that step's ingredients. After the last step, Next step goes back to the first.
   - It looks and reads like the app's cook mode (`src/features/cook/panel.tsx`, `steps.tsx`); frontend looks it over. No timers or overview on this page.
   - The sample's chicken cutlet, with its credit. **The only recipe whose steps and ingredients leave the server without an account**: that one by its id, never "all sample recipes", and never a paid one of a real creator. It's swapped for the owner's own when he has filmed one.
   - Without sound until the sound button is tapped. The video loads when that part is nearly in view and stops when it's gone. With Reduce Motion: a still picture and a play button. The buttons work with a keyboard.
3. **"You film it. Salt writes it down."**: the same recipe's strip of pictures with its cuts, and its steps with the time each starts. If there are more than five, the first five.
4. **"Makes $1,437.50"** (250 paying fans at $7) as it is now, then the short lines: "See who cooked it" first, then the three that are there, and "Write to us" once more. The row of food pictures goes: the page has enough of them now.
5. **On a computer** (planner's guess): 2 and 3 have the words on the left and the thing itself on the right, cook mode as wide as a phone; the money stays beside the headline.

No orphans, small iPhones and larger text too. The page stays quick: words and the first screen don't wait for a video.

**High craft** (owner, 07:29: "did you tell BE to be high craft"). This part is the argument for salt: a creator decides here in ten seconds whether we're any good. It's done when:

- **Next step feels instant.** The next step's video is ready before the tap. Never a black frame, a spinner or a flash, also where a step starts over.
- **Everything changes as one**: video, bars, words, ingredients, with the app's own motion (`Swap`: forward from the right, back from the left). The bar runs smoothly with the video, not in jumps.
- **Nothing jumps.** The part is as high as its longest step from the start, so the page under it never moves. Numbers in the money recipe have equal widths and don't wobble while you tap.
- **It feels like the app under a thumb**: a pressed state at once, 44 points to hit, no gray tap flash, no double-tap zoom, no text selected by accident. On a computer: hover, a visible focus ring, the arrow keys.
- **Sizes, spaces and colors are the design system's**, to the pixel, against the app's cook mode side by side.
- **A link sent in a message looks good**: a food picture, "Get paid for what you cook", salt. That's how creators will first see it.
- **Looked at, not assumed**: Safari's engine as well as Chrome, 320, 375, 393, 430, 768, 1280 and 1728 wide, light and dark, slow 4G. Then the live page once more.

Then hand it to frontend for the look and the motion (their task file) before it goes on the board as something to try. If something can't be made perfect, say which and why; don't leave it for the owner to find.

## cookwithsalt.com: online since 2026-12-26

Built 2026-12-26 (`docs/handoff.md`): the front page, a creator's link and their page. The Worker is in Cloudflare, so what you push is what people see. Left: look at both for real, cook mode on the front page most of all (built 2026-12-26; frontend looks it over). **Until the owner says so, nobody has a page** (`private.page_open`), and search engines stay away until launch.
Terms and Privacy go in when the planner says the texts are ready.

## Then: what's left of the creator tools

The owner's list (doc "Creator gaps", 2026-12-20); frontend's file has what each one looks like. All of its "now" is built. Your half, in this order (sharing a clip is dropped: the owner, 2026-12-24; look again once salt has a website to link to):

1. **Patreon, waits for the owner** (a Patreon developer account): "Already a member on Patreon? Connect Patreon" gives a creator's paying Patreon members their recipes here, as the Substack list does now (`linked_memberships` has room for
   it). Prepare nothing yet.
2. Only when creators ask: recommendations between creators, gifts, and web pages that search engines find.

## 4. Learn from the owner's edits

- What they change is in `private.edits` (SQL, server only): `what` holds `first` (Salt's version; null for drafts from before), `now`, `did`
  (merges, splits, moves, undos), `heard`, `looked`, `raw`, `duration`. Drafts are sent when closed, and once the app opens.
- One thing to look at already: 8 steps in 32 seconds, and the owner merged two. Taking out the limits on short videos may have
  tipped it towards too many steps. But the owner also published a 59-second silent video with all 12 of Salt's steps kept, so
  many short steps aren't wrong in themselves.
- **The owner's version is right about what the steps are, not about the exact moment** (owner, 2026-12-23: "I'm approximating as
  best as I can", Salt can see the frame a cut starts on). Learn from which steps they join, split, add, drop or reword, from
  ingredients and amounts, and from a start moved to a different shot or sentence. Before comparing starts, move theirs to the
  nearest cut or sentence start; if that's where Salt had it, it isn't a mistake. Never fit to differences under about a second.
- After a handful, show them what Salt got wrong most, in a few lines, and suggest rules for it.
- **Nothing from these videos goes in the repo:** it's public, and they're other people's Reels. No pictures, transcripts, words
  or answers. They go when the recipe is deleted.
- Report talking and silent videos separately. Don't fit the rules to a few videos.

## 5. Faster, where quality holds

- Reading the pictures is quick now (1 second for a minute of video, 4 for two, on the owner's phone, with the video playing). A
  recipe takes 8 to 12 seconds; what's left is looking (3 to 5) and writing the first step (2 to 4). Lost connections, which made two
  of the last twenty take 31 and 46 seconds, are asked again after 6 to 12 since 2026-12-24: check `client_logs` (area `split`, "trying again").
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
