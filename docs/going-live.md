# Going live with real money

How the switch goes, how we know it worked, and how we stop it. Settings: `docs/settings.md`. Why payments are built as they are: `docs/stripe-plan.md`.

**Nobody goes live before every row of "Proven first" is green.**

## Proven first, in a sandbox

Each row runs by itself in Stripe's sandbox, through our own server, after every push that touches payments: `payments.md` on branch `ci/payments-log` (31 of 31 on 2026-12-28). Last column: what the planner saw on 2026-12-26, and again a day later. "Planner" means tried by hand a second time, not only read in that log.

| What happens | What must be true afterwards | December 26 | December 27 |
|---|---|---|---|
| Subscribe | In within a few seconds; the creator gets what `creatorGets` says | right | right |
| Two taps, two phones, two open checkouts | One subscription; the second payment comes back whole | both kept paying | **right (planner):** the second ended by itself, all $7 back, $5.75 of it from the creator |
| Free trial, then the first payment | In from the first day, one payment on the right day | trial right | right |
| It renews | New end date, the creator paid | not tried | right |
| The card is declined | Still in while Stripe retries; the app says so, with a way to change the card | the app said nothing | right on the server; the banner in the app not seen with a real declined card |
| Two weeks declined | Out, and Stripe stops trying | not tried | right |
| Cancel | In until the end of the period, then out, no more payments | first half right | right, also after changing their mind |
| Refund, also from Stripe's dashboard | The fan has it all; the creator's part comes back from the creator | salt paid all $7 | **right (planner):** the creator's part came back by itself |
| Dispute | The creator's part comes back; no further payments; the owner hears of it | salt lost $22, charged again next month | **right (planner):** salt pays only Stripe's fees, the subscription ends, an alert is written |
| A creator leaves | Nobody pays for what they can't get | ended at once, nothing back | right: until their month ends |
| A fan deletes their account | Every subscription of theirs in Stripe ends, also one we don't know of | only those in our table | right |
| Founding months end | Every subscription moves to 10%, also when one of them fails | one failure held up the rest | right |
| Stripe can't reach us for an hour | Everything catches up by itself | not tried | right |
| The key is missing or the wrong kind | Nobody can subscribe, and it says so | everybody in for free | right in the code and its tests (planner read it); not tried on the server |
| Subscribes on a creator's web page, nobody we know | An account with that address, in, the creator paid | not built | right (rehearsal) |
| The same, and subscribes already | The newer one ends and is paid back whole | not built | right (rehearsal) |
| The same, and had the free trial | Ends at once, nothing charged | not built | right (rehearsal) |
| The same, the creator themselves, blocked, barred, or the creator gone | Ended and paid back | not built | right (the first in the rehearsal, the rest in tests) |
| Cancels at cookwithsalt.com/subscriptions | The link works once, the app knows, they can change their mind | not built | right (rehearsal) |

**Still for a person:** typing a card into Stripe's checkout page (it's guarded against robots). A creator setting up payouts from start to end: done by the owner on his iPhone on 2026-12-27, with test money. Both once more at the dress rehearsal.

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
