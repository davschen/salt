import {
  createContext,
  Fragment,
  use,
  useEffect,
  useEffectEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Pressable, View, type HostInstance } from 'react-native';
import type Animated from 'react-native-reanimated';
import type { AnimatedRef } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { dayHeading, sameDay } from '@/lib/cook-plan';
import type { CookTimer } from '@/lib/cooks';
import type { Rest, StepIn, Stretch, Time } from '@/lib/stretches';
import { clock, left } from '@/lib/timers';
import { duration } from '@/lib/timing';
import { haptic, StepRow, Text, Unroll, useUnroll, type TextProps } from '@/ui';

import { StepTick } from './step-tick';
import { partLeft, Progress } from './timer-pill';

/** The line's column, and from there to the words. */
const [RAIL, GAP] = [14, 16];
/** How far up a lit row reaches, over the room between it and the one before. */
const UP = 16;

/** A plan that waits for a new time: all of it dimmed, as what's done is. */
const Dim = createContext(false);
const Words = ({ tone, ...rest }: TextProps) => (
  <Text {...rest} tone={use(Dim) ? 'subtle' : tone} />
);

/** What the Overview adds: the steps, where you are, and what's behind you. */
export type AsYouCook = {
  now: number;
  /** A step's picture, by its place in the recipe. */
  picture: (step: number) => ReactNode;
  words: (step: number) => string;
  /** Shows that step. None before you start: its rows aren't buttons then. */
  onStep?: (step: number) => void;
  /** The list it's in: its bottom is the last you see. */
  floor: AnimatedRef<Animated.ScrollView>;
  /** Where you are, for the page to open there. */
  hereRef: Ref<HostInstance>;
};

/**
 * A recipe as you'd tell it: what to do and when to start it, and the rests between. With more than one day
 * each has its name over its own part, and a rest that goes into another stands between the two. One thin line
 * runs beside all of it, lit as far as where you are (owner, 2026-12-24).
 */
export function Timeline({
  stretches,
  ready,
  now,
  cook,
  edit,
  dim = false,
}: {
  stretches: Stretch[];
  /** When it's ready; none without a schedule. */
  ready?: number;
  now: number;
  cook?: AsYouCook;
  /** The start of a stretch that can move, as a button: a time in plain text can't be changed. */
  edit?: (stretch: Stretch) => ReactNode;
  /** Only a proposal: dimmed. */
  dim?: boolean;
}) {
  const at = (s: Stretch) => s.start ?? s.doneAt ?? (s.state === 'now' ? now : undefined);
  const days =
    ready !== undefined && stretches.some((s) => !sameDay(at(s) ?? ready, ready)) ? ready : null;
  /** The day a line is under, when that's another than the one before it. A rest between two is under neither. */
  const heading = (i: number, when: number | undefined) => {
    if (days === null || when === undefined) return null;
    const before = stretches.slice(0, i).findLast((s) => !s.between && at(s) !== undefined);
    return !before || !sameDay(when, at(before)!) ? dayHeading(when, now) : null;
  };
  const place = stretches.findIndex(isHere);
  /** The line begins here: first of all, or under a day's name. */
  const starts = (i: number) =>
    i === 0 || Boolean(stretches[i - 1].between) || heading(i, at(stretches[i])) !== null;
  return (
    <Dim value={dim}>
      <View className="px-5">
        {stretches.map((s, i) =>
          s.between ? (
            <View key={i} className="my-5 border-y border-background-subtle pt-2.5 pb-3 pl-7.5">
              {/* From the band's own edge, not from its words, which stand 30 in. */}
              {s.here ? <View className="absolute inset-y-0 -inset-x-5 bg-secondary" /> : null}
              <Mark of={s} now={now} side={RAIL} gap={GAP - 30} innerRef={cook?.hereRef} />
              <Pause rest={s} now={now} />
            </View>
          ) : (
            <Fragment key={i}>
              <DayName>{heading(i, at(s))}</DayName>
              {s.steps ? (
                <Work
                  stretch={s}
                  past={i < place}
                  starts={starts(i)}
                  {...{ now, cook }}
                  edit={edit?.(s)}
                />
              ) : (
                <Line
                  past={i < place || s.state === 'done'}
                  lit={s.here ? 'half' : 'none'}
                  of={s}
                  now={now}
                  hereRef={cook?.hereRef}>
                  <View className="py-3.25">
                    <Pause rest={s} now={now} />
                  </View>
                </Line>
              )}
            </Fragment>
          ),
        )}
        {/* The Overview says it at its top. */}
        {ready === undefined || cook ? null : (
          <>
            <DayName>{heading(stretches.length, ready)}</DayName>
            <View className="flex-row gap-4 pt-2.5">
              <View className="w-3.5 items-center pt-1.75">
                <View className="h-2 w-2 rounded-full bg-action" />
              </View>
              <Words variant="body-strong" className="flex-1 tabular-nums">
                {`Ready at ${clock(ready)}`}
              </Words>
            </View>
          </>
        )}
      </View>
    </Dim>
  );
}

const isHere = (s: Stretch) =>
  Boolean(
    s.here ||
    s.steps?.some((x) => x.here) ||
    s.times?.some((t) => t.here || t.step?.here || t.rest?.here),
  );

/** "Start at 7:30 PM", "Done at 7:44 PM", what its timer has left. Nothing for what you're in the middle of. */
function When({
  of,
  now,
  here,
}: {
  of: Pick<Stretch & Time, 'state' | 'start' | 'doneAt' | 'follows' | 'timer'>;
  now: number;
  here?: boolean;
}) {
  if (of.timer) return <TimeLeft timer={of.timer} now={now} here={here} />;
  const says =
    of.state === 'done'
      ? of.doneAt === undefined
        ? 'Done'
        : `Done at ${clock(of.doneAt)}`
      : of.follows
        ? 'Right after'
        : of.start === undefined
          ? null
          : of.start <= now
            ? 'Start now'
            : `Start at ${clock(of.start)}`;
  return says ? (
    <Words tone={of.state === 'done' ? 'subtle' : 'muted'} className="tabular-nums">
      {says}
    </Words>
  ) : null;
}

/** A stretch of work: what to do, when, its steps, and each time of what's done several times. */
function Work({
  stretch,
  past,
  starts,
  now,
  cook,
  edit,
}: {
  stretch: Stretch;
  /** You're further on. */
  past: boolean;
  /** The line begins with it. */
  starts: boolean;
  now: number;
  cook?: AsYouCook;
  edit?: ReactNode;
}) {
  const { words, state, times, here } = stretch;
  const steps = stretch.steps ?? [];
  // What's behind you is folded up: a tap shows it again.
  const folds = Boolean(cook) && state === 'done';
  const unrolls = useUnroll(!folds, { floor: cook?.floor });
  const { turn } = unrolls;
  const fold = useEffectEvent(() => turn(!folds));
  useEffect(() => fold(), [folds]);
  const inStep = steps.some((s) => s.here) || times?.some((t) => t.here || t.rest?.here);
  /** On its own lines: where you are when no step or time says it, and its timer, wherever you are. */
  const mark = { timer: stretch.timer, here: stretch.timer ? here : here && !(cook && inStep) };
  // Its rows from the top: the line is lit down to the one you're at.
  const rows = [
    Boolean(mark.here),
    ...steps.map((s) => Boolean(s.here && !stretch.timer)),
    ...(times ?? []).flatMap((t) => [
      Boolean(t.here && !(cook && t.step?.here)),
      Boolean(t.step?.here),
      Boolean(t.rest?.here),
    ]),
  ];
  const lit = (i: number): LitTo => {
    const at = rows.indexOf(true);
    return i < at ? 'all' : i === at ? 'half' : 'none';
  };
  const head = (
    <View className="flex-row gap-2">
      <Lit to={lit(0)} up={starts ? -START : 0} room={8} />
      <Mark of={mark} now={now} side={RAIL} gap={GAP} innerRef={cook?.hereRef} />
      <View
        // One line to a screen reader, unless there's a button in it, which it couldn't reach.
        accessible={!folds && !edit}
        accessibilityRole={folds || edit ? undefined : 'text'}
        className="flex-1">
        <Words variant="body-strong" tone={folds ? 'subtle' : 'text'}>
          {words}
        </Words>
        {/* With a section for each time, those say when. */}
        {edit && !folds ? (
          <View className="min-h-9 flex-row items-center gap-2 pt-1">
            <Words tone="muted">{isNow(stretch.start, now) ? 'Start' : 'Start at'}</Words>
            {edit}
          </View>
        ) : times && !folds ? null : (
          <When of={stretch} now={now} here={here} />
        )}
      </View>
    </View>
  );
  return (
    <Line past={past || state === 'done'} starts={starts}>
      {folds ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: unrolls.open }}
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={() => {
            haptic('select');
            unrolls.toggle();
          }}>
          {head}
        </Pressable>
      ) : (
        head
      )}
      <Unroll by={unrolls}>
        {cook && steps.length ? (
          <View className="pt-2">
            {steps.map((s, i) => (
              <Step
                key={s.step}
                // With a timer it's said beside that.
                is={stretch.timer ? { ...s, here: undefined } : s}
                lit={lit(1 + i)}
                cook={cook}
              />
            ))}
          </View>
        ) : null}
        {times ? (
          <View className="pt-3.5 pb-1">
            {times.map((t, i) => (
              <Once
                key={i}
                time={t}
                last={i === times.length - 1}
                lit={[0, 1, 2].map((n) => lit(1 + steps.length + 3 * i + n))}
                {...{ now, cook }}
              />
            ))}
          </View>
        ) : null}
      </Unroll>
    </Line>
  );
}

/** One time of several, with the rest after it: on the line of what it's part of. */
function Once({
  time,
  last,
  lit,
  now,
  cook,
}: {
  time: Time;
  last: boolean;
  /** Its line: beside its name, its step and its rest. */
  lit: LitTo[];
  now: number;
  cook?: AsYouCook;
}) {
  const { name, state, rest, step } = time;
  // What's behind you is only its two lines.
  const over = rest?.state === 'done';
  const place = { now, side: RAIL, gap: GAP, innerRef: cook?.hereRef };
  return (
    <>
      <View>
        <Lit to={lit[0]} />
        <Mark of={{ here: time.here && !(cook && step?.here) }} {...place} />
        <View accessible accessibilityRole="text">
          <Words variant="body-strong" tone={state === 'done' ? 'subtle' : 'text'}>
            {name}
          </Words>
          <When of={time} now={now} />
        </View>
        {cook && step && state !== 'done' ? (
          <View className="pt-1.5">
            <Step is={step} lit={lit[1]} cook={cook} />
          </View>
        ) : null}
      </View>
      {rest && !over ? (
        <View className="py-2.25">
          <Lit to={lit[2]} />
          <Mark of={rest} {...place} />
          <Pause rest={rest} now={now} />
        </View>
      ) : last ? null : (
        <View className="h-3.5" />
      )}
    </>
  );
}

/** The line's top, level with the letters beside it, where it begins. */
const START = 5;

/** The line at the left, all lit when it's behind you, and what's beside it. */
function Line({
  past,
  starts = false,
  lit = 'none',
  of,
  now = 0,
  hereRef,
  children,
}: {
  past: boolean;
  starts?: boolean;
  lit?: LitTo;
  /** Whether you're here, and the timer that runs here. */
  of?: Marked;
  now?: number;
  hereRef?: Ref<HostInstance>;
  children: ReactNode;
}) {
  return (
    <View className="flex-row gap-4">
      <View className="w-3.5 items-center" style={{ paddingTop: starts ? START : 0 }}>
        <View className={`w-0.5 flex-1 ${past ? 'bg-action' : 'bg-background-strong'}`} />
      </View>
      <View className="flex-1">
        <Lit to={lit} />
        {of ? <Mark of={of} now={now} side={RAIL} gap={GAP} innerRef={hereRef} /> : null}
        {children}
      </View>
    </View>
  );
}

type LitTo = 'all' | 'half' | 'none';
const RAIL_AT = -GAP - RAIL / 2 - 1;
/** The page's own margin, which a band crosses. */
const EDGE = 20;
/**
 * The line beside one row, over the plain one: down to its middle where you are. That row stands on a band from edge
 * to edge of the screen, as in the plain list, `room` more than itself above and below.
 */
const Lit = ({ to, up = UP, room = 0 }: { to: LitTo; up?: number; room?: number }) =>
  to === 'none' ? null : (
    <>
      {to === 'half' ? (
        <>
          <View
            pointerEvents="none"
            className="absolute bg-secondary"
            style={{ left: -GAP - RAIL - EDGE, right: -EDGE, top: -room, bottom: -room }}
          />
          <View
            pointerEvents="none"
            className="absolute w-0.5 bg-background-strong"
            style={{ left: RAIL_AT, top: '50%', bottom: -room }}
          />
        </>
      ) : null}
      <View
        pointerEvents="none"
        className="absolute w-0.5 bg-action"
        style={{ left: RAIL_AT, top: -up, bottom: to === 'half' ? '50%' : 0 }}
      />
    </>
  );

/** It starts at once: "now", not a minute no picker has. */
export const isNow = (start: number | undefined, now: number) =>
  start !== undefined && start < now + 60_000;

type Marked = { here?: boolean; timer?: CookTimer };
/** A timer's ring, and the room round the dot alone, which the line leaves free. */
const [RING, CLEAR] = [20, 18];

/**
 * On the rail beside what it's in (`side` wide, `gap` away). The dot is always you, the ring always a timer: it
 * stands around the dot where you wait, and alone where one runs while you're somewhere else.
 */
function Mark({
  of: { here, timer },
  now,
  side,
  gap,
  innerRef,
}: {
  of: Marked;
  now: number;
  side: number;
  gap: number;
  innerRef?: Ref<HostInstance>;
}) {
  const ink = useCSSVariable('--color-action') as string;
  if (!here && !timer) return null;
  const size = timer ? RING : CLEAR;
  return (
    <View
      ref={here ? innerRef : undefined}
      // iOS leaves out a view with nothing to draw, and then it can't be found.
      collapsable={false}
      pointerEvents="none"
      // With a timer the words beside it say it.
      accessible={!timer}
      aria-hidden={Boolean(timer)}
      accessibilityLabel={timer ? undefined : 'You’re here'}
      className="absolute inset-y-0 z-1 justify-center"
      style={{ left: -gap - side / 2 - size / 2 }}>
      <View
        // So that the line stops short of it.
        className={`items-center justify-center rounded-full ${here ? 'bg-secondary' : 'bg-background'}`}
        style={{ width: size, height: size }}>
        {timer ? (
          <View className="absolute inset-0">
            <Progress size={RING} stroke={2} part={partLeft(timer, now)} ink={ink} />
          </View>
        ) : null}
        {here ? (
          <View className={`rounded-full bg-action ${timer ? 'h-2 w-2' : 'h-2.5 w-2.5'}`} />
        ) : null}
      </View>
    </View>
  );
}

/** "Rest 45 min", or while it runs its ring and what's left. */
function Pause({ rest, now }: { rest: Rest; now: number }) {
  if (rest.timer) return <TimeLeft timer={rest.timer} now={now} here={rest.here} says="Rest" />;
  return (
    <Words accessibilityRole="text" tone={rest.state === 'done' ? 'subtle' : 'muted'}>
      {rest.words}
    </Words>
  );
}

/** What a timer has left, in words. Its ring is on the rail. */
function TimeLeft({
  timer,
  now,
  here,
  says,
}: {
  timer: CookTimer;
  now: number;
  here?: boolean;
  says?: string;
}) {
  const ms = left(timer, now);
  const minutes = Math.floor(ms / 60_000);
  const seconds = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const paused = timer.paused === undefined ? '' : ', paused';
  const line = (time: string) =>
    says ? `${says}, ${time}` : time[0].toUpperCase() + time.slice(1);
  const time = ms < 3_600_000 ? `${minutes}:${seconds}` : duration(ms / 1000);
  const spoken =
    minutes === 0 ? 'under a minute' : minutes === 1 ? '1 minute' : `${minutes} minutes`;
  return (
    <Words
      variant="body-strong"
      accessibilityRole="text"
      // Not the seconds: they'd be read again and again.
      accessibilityLabel={`${here ? 'You’re here. ' : ''}${line(ms <= 0 ? 'time’s up' : `${ms < 3_600_000 ? spoken : time} left${paused}`)}`}
      className="tabular-nums">
      {line(ms <= 0 ? 'time’s up' : `${time} left${paused}`)}
    </Words>
  );
}

/** A step's row, smaller than in the plain list: it's part of something here. */
function Step({ is, lit, cook }: { is: StepIn; lit: LitTo; cook: AsYouCook }) {
  const dim = use(Dim);
  const done = is.state === 'done' && !is.here;
  const name = `Step ${is.number}`;
  const label = `${name}${is.state === 'done' ? ', done' : ''}. ${cook.words(is.step)}`;
  const look = 'min-h-11 flex-row items-center gap-3 py-1.75';
  const { onStep } = cook;
  const row = (
    <>
      <Lit to={lit} />
      <Mark of={{ here: is.here }} now={cook.now} side={RAIL} gap={GAP} innerRef={cook.hereRef} />
      <StepRow
        picture={
          <View className="h-13.75 w-11 overflow-hidden rounded-sm bg-secondary">
            {cook.picture(is.step)}
            {is.state === 'done' || dim ? <StepTick check={is.state === 'done'} /> : null}
          </View>
        }
        name={name}
        nameTone={is.here ? 'text' : done || dim ? 'subtle' : 'muted'}>
        <Words numberOfLines={2} tone={done ? 'subtle' : 'text'}>
          {cook.words(is.step)}
        </Words>
      </StepRow>
    </>
  );
  return onStep ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(is.here) }}
      onPress={() => onStep(is.step)}
      className={look}>
      {row}
    </Pressable>
  ) : (
    <View accessible accessibilityRole="text" accessibilityLabel={label} className={look}>
      {row}
    </View>
  );
}

const DayName = ({ children }: { children: string | null }) =>
  children ? (
    <Words variant="label" tone="muted" accessibilityRole="header" className="pb-3">
      {children}
    </Words>
  ) : null;
