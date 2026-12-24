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

- **Don't hold finished work back for the simulator** (the owner, 2026-12-24, about "GitHub has no free Mac": "is that really a blocker to testing on an iPhone? Gotta be a better way besides waiting"). Their iPhone is the test: nobody else has
  the app yet. Put what's waiting on `try/float2` (the pickers, the overview out of its button, the timers' words) on `feature/backend` now, once `npm run check` and a look in the browser are fine, and say on the board that it hasn't been
  seen on an iPhone. From now on the simulator runs beside it, never before it: for what's hard to tell from the owner's words. A run that has waited 10 minutes for a Mac: go on without it. Something breaks on their phone: put the
  last good version back first, then fix.

- **The schedule's pickers have to be the iPhone's, all of it, not only what's inside** (owner, 2026-12-24: "I don't like how all the pickers show up in the schedule page now. Why don't they feel native? Feels like you built them custom").
  They're right: the calendar and the wheels are the phone's, but the box is ours (flat brown, our border and shadow), it's just there instead of growing out of what you tapped, and the time is three wheels with a highlight each, where
  the phone's own has one band across.
  - Use the system's compact picker, which brings its own glass popover, its animation, its place and its closing: `@react-native-community/datetimepicker` (9.2.1, in Expo Go), `display="compact"`, one for the day and one for the time,
    laid over the title's two lines, unseen (opacity just above 0, so that it still takes the tap; scaled to cover the line). It has what `@expo/ui`'s lacks: `minuteInterval={15}`, with `minimumDate` and `maximumDate`, from which it rolls
    back by itself. `themeVariant="dark"`, `accentColor` our action colour. Edit start time the same, over the button.
  - Then `when-pickers.ios.tsx`'s wheels and the floating box go. The chevrons stay down: the system doesn't say when it's open.
  - If the tap or the popover's place isn't right like that: `Popover` from `@expo/ui/swift-ui` around the title, with the same picker (`display="spinner"`, `"inline"` for the day) inside.
  - Look at it on the simulator before it goes out, next to Apple's own (Calendar, New event), and put the pictures of both in `ci/float`.
- **"When should it be ready?" is too close to the day and time under it** (owner, on their iPhone). iOS sets our capitals high in their line, so what the prototype shows as 17 from the words to the capitals was 5 there (`ci/float`, `s1-title.png`). Make it
  16 on the phone, measured on the simulator, and keep the distance between the two lines.
- **Every page scrolls, also when it all fits** (owner, 2026-12-24, about the schedule: "that page should scroll always. I don't like static feeling pages that don't scroll"). `alwaysBounceVertical` on the schedule, and on every other page
  with a `ScrollView` or a list; look through them all for ones that switch it off. Not what is a stage rather than a page: the feed, the full-screen video, a step's video and buttons (its words do). Put it in `docs/design-system.md`
  as a rule.

## Now: the Continue bar opens into cook mode

The rest of "what floats at the bottom is one stack" is done. Left: iOS's zoom from the bar (`ZOOMS` in `cook/continue-bar.tsx`), being tried on the simulator (`try/float`, results on `ci/float`).

## Next: the overview is the timeline

Agreed with the owner, 2026-12-24, after backend's half ("Cook mode knows the schedule" in their file). The look: `prototypes/cook-schedule` (`index.html`: a simple recipe, with a schedule, while cooking; `repeats.html`; `timer.html`, whose
header is not what was chosen).

**From backend, ready** (`src/lib/stretches.ts`, `repeats.ts`):

- `timelineOf(recipe, plan, cooking)`: all of it, done or not; `plan` may be null (no times then). Each stretch has `words`, `state` (done, now, next), `start` (not for a stretch you're in the middle of), `doneAt` (not known for cooks begun before this), `steps` (chapter
  position `step`, `number`, `state`, `here`), `times` for repeats and `timer`. A rest is one without `steps`: "Rest 45 min", "Rested 45 min", with its `timer`. `here` is on exactly one step, time or rest: the dot. `between` and `part` as before.
- `times`: `name` ("First fold"), `start`, `follows` ("Right after"), `doneAt`, `rest` (the same as other rests), and `step` when each time has its own; otherwise the step is in the stretch's `steps`. The schedule page has them from `stretchesOf` too.
- `stretchName(timeline, step)`: the top of a step, null for a recipe with only one.
- `waitOf(recipe, plan, cooking, now, step)`: `start` for the button, `then` for under the ring and the notification, `next` (the chapter to show), `until`, and `needs` (ask that before Finish early on a long rest). Its `ms` is what the timer runs, as `steps.tsx` does already.
  "Rest until 8:15 PM" needs a `now` that ticks, also without a timer. Under ten minutes it says "Start 5 min": a clock time is no help then.
- `countOf(chapters, first, { step, round })`: "Fold 3 of 4", also across steps; null when it isn't repeated. `doneLine` says "Time for the third fold", "Time to shape".

1. **One page, no tabs.** The overview's list of steps is the timeline. A recipe without rests: the plain list, as now. With a schedule: days as headers, stretches with their start and their steps under them, rests, and the night's band, the
   same parts as the schedule page (share them). "Ready tomorrow at 7:00 PM" opens the schedule. While you cook: no video at the top, done stretches fold up ("Done at 7:44 PM", fainter), the rest that runs has its ring and time, a dot on the
   rail says where you are, and the page opens there. Servings and ingredients stay at the top. A step's row still opens it.
2. **Repeats: each time has its own section, indented** under the stretch it's part of (`repeats.html`): the stretch's bar runs down the whole group, and inside it, 30 further in, each time has a thinner bar, its name ("First fold"), its
   start, and the rest after it. One step done four times: its picture once, under the stretch's name. A step for each time: under that time. The dot and the ring are on the inner bar while you're in it. On the schedule page the same,
   without the steps.
3. **The overview grows out of its button and goes back into it** (owner: "page -> shrink to button then button -> expand to page"). Going to a step from it: the page shrinks into the Overview button at the top right, the step already there
   behind it. Overview: the button grows into the page, from its own place and corners. "Back to step 5" and dragging the page down shrink it again; a drag can be turned back halfway. `flight.ts` does this for recipes. Reduce Motion: a fade.
4. **The top of a step:** the name of the stretch you're in, "Mix and knead", in the middle, in place of "Cook mode"; nothing for a recipe with only one. No on time or late: when you're late, the times move.
5. **The timer in the schedule's words:** the button says "Rest until 8:15 PM"; in the ring, under the time that's left, "Stretch and fold at 8:15 PM"; under it that next step, with its picture. The Continue bar and the notification say
   the same. Finish early stays; before a night or a long rest it asks once ("It needs until tomorrow, 3:45 PM").

## Then: comments on a step

Backend's half is there:

- `useComments` gives each comment's `step` (the number as you read it; none: the whole recipe) and `moment` (seconds, to play). `countByStep(comments)` in `@/lib/comments` counts them, answers too.
- To write on a step: `addComment` with `moment: momentIn(chapters, duration, index, pausedAt)` (same file). A reply needs no moment: it goes with what it answers.
- `locked: true`: the creator's answer, for subscribers. `text` is empty, because the words never leave the server; the blurred line has to be made up. For now the sheet says "Answered. Subscribe to read it."
- Who can't watch a paid recipe can't write on its steps, nor answer there: the database refuses, so hide or swap the row. About the whole recipe they can, as before.
- News has a kind `comment` ("Ana asked about step 3 of …"), with a switch in the settings ("Comments", under your recipes). The words are plain: change them as you like.
- Sample: "Tandoor lavash" (`r-cake`) has a question on step 1 with a locked answer.

- In cook mode a small count at the right of "Step 5 of 9", only when there are any, or when you may write (then the icon alone). It opens the comments sheet with this step's only, and writes there.
- In the recipe's own comments they're all together; one on a step says "Step 3", and tapping that plays its moment.
- The creator's answer comes first under a question. Locked, on a paid recipe: their picture and "Maria answered", the words as a blurred line, and Subscribe. The row to write on a step says Subscribe too, for who can't.
- No choice to show or hide the time yet: the step is enough.

## Then: what's left of the creator tools

From the owner's list of what would keep a creator from coming (their doc "Creator gaps", 2026-12-20). Everything it called "now" is built. In this order, each with a quick mock first if there's something new to look at, and each after
backend's half:

1. Only when creators ask: "Recommended by" on a creator's page (up to three creators they choose), and giving a subscription as a gift.

## Later: the feed when you flip fast

The owner calls the feed smooth, so no hurry. But their phone counts (`client_logs`, area `feed`): one swipe at a time misses no frames; in a quick row (about one every 0.7 s) later swipes stall 30 to 100 ms, with a third of the way
to go. Best guess: what waits for the page to stand still (`settle` in `recipe-feed.tsx`: the next page's player, the copy in the layer, Home scrolling to its picture underneath) lands in the next swipe.

- Mount two pages ahead, not one, so that nothing is urgent, and do everything else only after 300 ms without a finger or movement. Check what a second waiting video costs in loading.
- Done when a quick row of ten has no stall over 25 ms on the owner's phone. Then `swipe-watch.ts` goes.
