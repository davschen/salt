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

- **Say which build the phone runs** in `client_logs`: `app_version` is always 1.0.0, so we can't tell a bug from an app that hasn't been reopened (it was
  that on 2026-12-23, with the cuts). The commit's first 7 letters, put in by `eas-update.yml` (an `EXPO_PUBLIC_` variable, say).

## Now: payouts without leaving salt

The owner, 2026-12-23, on the sign-up "inside salt": "It's actually just one screen pulling up that makes you set up Stripe outside of the app anyway. Is there no
direct API?" They're right. Our accounts have Stripe's own dashboard (`dashboard: 'express'`), and for those Stripe makes everyone sign in to Stripe, in a window of
its own, before its form opens; that can't be turned off. (On their phone: the session was made, and they closed it 20 seconds later.)

**Want:** Continue in Earnings goes straight into Stripe's form, in salt's look. No Stripe window, no Stripe login, to the end.

**How:** accounts without a Stripe dashboard, where salt is the one collecting what Stripe needs. The form stays Stripe's (same component), so Stripe still keeps up
with what the law asks. Not our own form through the API: that means handling SSNs and reworking it every six months.
- `payouts` creates the account with `dashboard: 'none'` and `defaults.responsibilities.requirements_collector: 'application'` (fees and losses stay ours, as now), and the
  session with `components.account_onboarding.features.disable_stripe_user_authentication: true`, which Stripe only allows for such accounts.
  https://docs.stripe.com/connect/supported-embedded-components/account-onboarding.md?platform=react-native
- An account's kind can't be changed: unlink the owner's sandbox one so they get a new one, and mind that anyone with an old one still works.
- The page that opens when the form doesn't load has to work for these too (Stripe's hosted onboarding does); check that.
- **Rehearse it in the sandbox to the end:** test details, transfers `active`, a paid subscription splits as before.
- If Stripe refuses any of it for a `recipient`, stop and write what it said in `docs/handoff.md`: the planner decides.

**What salt takes on by it** (put it in `docs/stripe-plan.md`): creators can't log in to Stripe, so salt shows them their payouts and lets them change their bank. Make sessions
for that too (`payouts` in Stripe's components, `ConnectPayouts` in the app); frontend builds the screen. When Stripe needs something more, salt has to
say so: a notification and `payoutsMissing`, and the form opens again. Check who files the 1099s for these accounts and what that costs.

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
