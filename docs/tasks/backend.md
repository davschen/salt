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

- **(From the frontend) `Media.hue`** isn't used by any screen any more; drop it when convenient.

## Next: Stripe's sign-up inside salt, the server's part

The owner set up payouts on their phone (2026-12-23, works) and disliked it: Stripe's page looks bad on a phone. Stripe has an embedded
version that sits in our app in our colours and fonts, and keeps up with the rules by itself (`ConnectAccountOnboarding` in
`@stripe/stripe-react-native`, https://docs.stripe.com/connect/get-started-connect-embedded-components?platform=react-native).

- An account session for the signed-in creator, `account_onboarding` only: make the account if there's none yet (as `payouts` does), then
  give back the client secret. Each is used once; never log or keep it. Hand it over in `@/data` as `payoutSession()`.
- The accounts stay as they are: Stripe collects the details. Taking that on ourselves would remove Stripe's phone check, but makes us
  answer for people's identity papers and their debts.
- Prefill what we know: name, email, and that it's a person, so there's less to type.
- The publishable key is public by design; read it from the sandbox through the Stripe connector and keep it with the other public ones.
- Stripe's own page stays as the way out if the embedded one doesn't load.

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

- Reading the pictures took 7 of the 12 seconds on the owner's iPhone. You've started on this ("Read the
  video's stored pictures first"): check it on the owner's phone (`client_logs`, area `split`), because an
  earlier quick way was taken out while a crash was being found. Also measure whether the video playing
  meanwhile slows it.
- Get the number of steps right without losing real cuts under 4 seconds (`docs/split-video-results.md`).
