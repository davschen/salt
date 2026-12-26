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

- **Salt's own address on every email** (owner, 2026-12-25: cookwithsalt.com is theirs, verified in Resend, and hello@cookwithsalt.com reaches them). Sign-in codes already use it (Supabase's sender). The functions still send
  from Resend's test address, which only reaches the owner: make `salt <hello@cookwithsalt.com>` what `FROM` falls back to in `_shared/email-recipe.ts` and `renewals`, in one place, and hello@cookwithsalt.com what `CONTACT` falls back to.
  Reminders still wait for a live Stripe key. No new secret needed. Say so in `docs/stripe-plan.md` and the stack table in `AGENTS.md`.

- **A new person's name comes after the code** (frontend's sign-in fix, 2026-12-25): the account exists before salt knows a name, and `handle_new_user` then shows the front half of their email address to everyone. Never show any part of an email:
  until they've given a name, call them "New cook" (planner's guess), and let the app tell "hasn't given a name yet" from a real one. Nobody's existing name changes. Tell frontend in `docs/handoff.md` how to read it.

## Next: a creator's link and their web page

The owner, 2026-12-26 00:00: "yeah build it". It's how fans get to salt, so it comes before inviting anybody. `prototypes/link/index.html` (the pictures there are stand-ins): 1 and 2 are frontend's, the web page (3) is yours to serve and frontend's to look over.

1. **An address for everyone who has posted a recipe**: `cookwithsalt.com/maria`. Made from their name with the first recipe (small letters a to z, digits and hyphens, 2 to 30; taken: add a number), and they can change it.
   - An old address keeps leading to them and never goes to anybody else: it's in their bio, on videos and in posts.
   - Not to be had: salt, terms, privacy, support, help, about, app, api, admin, www, recipe, creator, settings, sign-in and whatever else the site needs later. The same words the app doesn't allow in a name, if there are any.
   - Maria's kitchen, the sample creator, gets `maria`. Tell frontend in `docs/handoff.md` how to read and change it.
2. **The web page**, in this repo, small and made on the server, so that a link in a message or on Instagram shows the creator's name and picture. Name, about, recipes with a lock on the paid ones, a button to the app. No sign-in, no comments, no cookies.
   - A free recipe plays on the page. A paid one shows the same first seconds as the app, then the button (`supabase/functions/video` decides, never the page). Nothing more of a paid recipe is sent to the browser: no steps, no ingredients, unless the app shows them to everybody.
   - Someone blocked, suspended or gone: "This page isn't here".
   - The button says "Coming to iPhone soon" and does nothing until there's an App Store page. Opening the app straight from the link needs the Apple account (January): leave it out now.
   - Planner's guess: a Cloudflare Worker, since the domain is there, on the free plan. How it gets published without a key in this repo or in a chat is yours to suggest; what the owner or Muse has to click goes on the board, in words for a phone.
3. **Until the owner says so, only Maria's kitchen has a page.** His own recipes are tests with other people's Reels: they must not be on the open web, not for an hour. Every other address says "This page isn't here", and search engines are told to stay away from all of it until launch.
4. `cookwithsalt.com` itself, `/terms` and `/privacy` aren't yours yet: the planner draws the front page, and the two texts still have gaps.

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
