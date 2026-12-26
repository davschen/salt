# Going live with real money

How the switch goes, how we know it worked, and how we stop it. Settings: `docs/settings.md`. Why payments are built as they are: `docs/stripe-plan.md`.

**Nobody goes live before every row of "Proven first" is green.**

## Proven first, in a sandbox

Each row runs by itself with Stripe's test clocks (task 6 in `docs/tasks/backend.md`), and again before every "ship it" that touches payments. Last column: what the planner saw on 2026-12-26 with the code as it was.

| What happens | What must be true afterwards | Seen |
|---|---|---|
| Subscribe | In within a few seconds; the creator gets what `creatorGets` says | works, under 6 seconds |
| Two taps, two phones, two open checkouts | One subscription; the second payment comes back whole | **broken:** both kept paying, and after one ended the fan had nothing and couldn't stop the other |
| Free trial, then the first payment | In from the first day, one payment on the right day | trial works |
| It renews | New end date, the creator paid | to do |
| The card is declined | Still in while Stripe retries; the app says so, with a way to change the card | still in; **the app says nothing** |
| Two weeks declined | Out, and Stripe stops trying | to do |
| Cancel | In until the end of the period, then out, no more payments | the first half works |
| Refund | The fan has it all; the creator's part comes back from the creator | **broken:** Salt pays all $7, the creator keeps $5.75 |
| Dispute | The creator's part comes back; no further payments; the owner hears of it | **broken:** Salt loses $22 of a $7 payment, the fan stays in and is charged again |
| A creator leaves | Nobody pays for what they can't get | **broken:** everything ends at once, nothing comes back |
| A fan deletes their account | Every subscription of theirs in Stripe ends, also one we don't know of | **broken:** only the ones in our table |
| Founding months end | Every subscription moves to 10%, also when one of them fails | **broken:** one failure holds up the rest |
| Stripe can't reach us for an hour | Everything catches up by itself | to do |
| The key is missing or the wrong kind | Nobody can subscribe, and it says so | **broken:** everybody gets in for free |

## The switch

| | Step | Who | When |
|---|---|---|---|
| 1 | The table above is green | builders | by January 15 |
| 2 | Company, tax number, bank account | the owner | January 4 to 15 |
| 3 | Stripe's live account: the form, then the dashboard list in `docs/settings.md` | the owner, words ready to paste | when the bank account is there |
| 4 | Terms and Privacy open, with the company's name and address | planner, after the lawyer | before 5 |
| 5 | The real copy is made, empty, and the deploy fills it | planner and backend | same week |
| 6 | **Dress rehearsal:** a new sandbox made with "Copy live account to sandbox", its keys in the real copy, the whole table once more there, and once by hand on an iPhone | builders, then the owner | two days |
| 7 | The rehearsal's people and Stripe ids are deleted; the check says the copy is empty | backend | same day |
| 8 | The two live keys go into the real copy | the owner, 2 minutes | an ordinary Tuesday morning |
| 9 | The server sets up Stripe and checks itself: every line green, or nobody can subscribe | by itself | 1 minute |
| 10 | The first creator sets up payouts for real | the creator, with the owner | same week |
| 11 | The first real subscription, watched from tap to payout | a real fan | then |

**No test payments in live.** Stripe's terms don't allow trying out live mode with a real card. The first payment is a real one, by somebody who wants what they buy. That's why step 6 has to be exact.

## The switch that stops it

One row in the database, three positions, changed by the planner in seconds:

- **open**: as normal.
- **paused**: nobody new can subscribe ("Subscribing is closed for a moment. Try again later."). Everybody who pays keeps what they have, and renewals go on.
- **closed**: as paused; it's also where every copy starts, and where it goes by itself when a check fails.

**After the first real subscription there's no going back to the sandbox keys.** The server would stop hearing about people who are paying. Pausing is the way back; then fix it.

## The first two weeks

Every morning, the nightly check's result and three numbers: payments that failed, refunds, disputes. After the 1st: did every creator's payout arrive?

## If something happens

| What | First | Then |
|---|---|---|
| A fan paid and isn't in | Run the nightly check now: it reads Stripe and puts them in | Find out why the message didn't arrive |
| A fan was charged twice | Refund the second, with the creator's part | The nightly check must have caught it: find out why not |
| A dispute | It's answered from the owner's dashboard within a week; the creator's part is back already | More than one in a hundred payments: pause, and look at who's paying |
| A creator's payout failed | They hear it from us, with the button to their bank | |
| Stripe asks the owner for something | The same day: Stripe can stop payouts | |
| A key got out | Make a new one in Stripe, put it in Supabase, then end the old one | Read Stripe's log for what was done with it |
| Payments look wrong and nobody knows why | **Pause.** Then look | |
