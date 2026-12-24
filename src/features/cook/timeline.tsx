import { Check } from 'lucide-react-native';
import { Fragment, useState, type ReactNode, type Ref } from 'react';
import { Pressable, View, type HostInstance } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { dayHeading, sameDay } from '@/lib/cook-plan';
import type { CookTimer } from '@/lib/cooks';
import type { Rest, StepIn, Stretch, Time } from '@/lib/stretches';
import { clock, left } from '@/lib/timers';
import { duration } from '@/lib/timing';
import { haptic, Icon, StepRow, Text, Unroll, useUnroll } from '@/ui';

import { partLeft, Progress } from './timer-pill';

/** The rail's column, and the one inside a stretch for what's done several times. */
const [RAIL, INNER] = [14, 12];

/** What the Overview adds: the steps, where you are, and what's behind you. */
export type AsYouCook = {
  now: number;
  /** A step's picture, by its place in the recipe. */
  picture: (step: number) => ReactNode;
  words: (step: number) => string;
  onStep: (step: number) => void;
  /** Where you are, for the page to open there. */
  hereRef: Ref<HostInstance>;
};

/**
 * A recipe as you'd tell it: what to do and when to start it, and the rests between. With more than one day
 * each has its name over its own part, and a rest that goes into another stands between the two. What's done
 * several times has a section for each, inside the stretch. The schedule page and the Overview both draw it.
 */
export function Timeline({
  stretches,
  ready,
  now,
  cook,
  edit,
}: {
  stretches: Stretch[];
  /** When it's ready; none without a schedule. */
  ready?: number;
  now: number;
  cook?: AsYouCook;
  /** The start of a stretch that can move, as a button: a time in plain text can't be changed. */
  edit?: (stretch: Stretch) => ReactNode;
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
  return (
    <View className="px-5">
      {stretches.map((s, i) =>
        s.between ? (
          <View key={i} className="my-5 border-y border-background-subtle pt-2.5 pb-3 pl-7.5">
            {/* From the band's own edge, not from its words, which stand 30 in. */}
            <Mark of={s} now={now} side={RAIL} gap={16 - 30} innerRef={cook?.hereRef} />
            <Pause rest={s} now={now} />
          </View>
        ) : (
          <Fragment key={i}>
            <DayName>{heading(i, at(s))}</DayName>
            {s.steps ? (
              <Work stretch={s} now={now} cook={cook} edit={edit?.(s)} />
            ) : (
              <Line rail={<Dots rest={s} />} of={s} now={now} hereRef={cook?.hereRef}>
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
            <Text variant="body-strong" className="flex-1 tabular-nums">
              {`Ready at ${clock(ready)}`}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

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
    <Text tone={of.state === 'done' ? 'subtle' : 'muted'} className="tabular-nums">
      {says}
    </Text>
  ) : null;
}

/** A stretch of work: what to do, when, its steps, and each time of what's done several times. */
function Work({
  stretch,
  now,
  cook,
  edit,
}: {
  stretch: Stretch;
  now: number;
  cook?: AsYouCook;
  edit?: ReactNode;
}) {
  const { words, state, times, here } = stretch;
  const steps = stretch.steps ?? [];
  // What's behind you is folded up: a tap shows it again.
  const [opened, setOpened] = useState(false);
  const folds = Boolean(cook) && state === 'done';
  const unrolls = useUnroll(!folds || opened);
  const done = times ? times.filter((t) => t.state === 'done').length / times.length : 0;
  const part = !cook || state === 'done' ? 1 : done;
  const inStep = steps.some((s) => s.here) || times?.some((t) => t.here || t.rest?.here);
  /** On its own lines: where you are when no step or time says it, and its timer, wherever you are. */
  const mark = { timer: stretch.timer, here: stretch.timer ? here : here && !(cook && inStep) };
  const head = (
    <View className="flex-row gap-2">
      <Mark of={mark} now={now} side={RAIL} gap={16} innerRef={cook?.hereRef} />
      <View
        // One line to a screen reader, unless there's a button in it, which it couldn't reach.
        accessible={!folds && !edit}
        accessibilityRole={folds || edit ? undefined : 'text'}
        className="flex-1">
        <Text variant="body-strong" tone={folds ? 'muted' : 'text'}>
          {words}
        </Text>
        {/* With a section for each time, those say when. */}
        {edit && !folds ? (
          <View className="min-h-9 flex-row items-center gap-2 pt-1">
            <Text tone="muted">{isNow(stretch.start, now) ? 'Start' : 'Start at'}</Text>
            {edit}
          </View>
        ) : times && !folds ? null : (
          <When of={stretch} now={now} here={here} />
        )}
      </View>
    </View>
  );
  return (
    <Line rail={<Bar part={part} />} hereRef={cook?.hereRef}>
      {folds ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: opened }}
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={() => {
            haptic('select');
            setOpened(!opened);
          }}>
          {head}
        </Pressable>
      ) : (
        head
      )}
      <Unroll by={unrolls}>
        {cook && steps.length ? (
          <View className="pt-2">
            {steps.map((s) => (
              <Step
                key={s.step}
                // With a timer it's said beside that.
                is={stretch.timer ? { ...s, here: undefined } : s}
                cook={cook}
                side={RAIL}
                gap={16}
              />
            ))}
          </View>
        ) : null}
        {times ? (
          <View className="pt-3.5 pb-1">
            {times.map((t, i) => (
              <Once key={i} time={t} last={i === times.length - 1} now={now} cook={cook} />
            ))}
          </View>
        ) : null}
      </Unroll>
    </Line>
  );
}

/** One time of several, with the rest after it. */
function Once({
  time,
  last,
  now,
  cook,
}: {
  time: Time;
  last: boolean;
  now: number;
  cook?: AsYouCook;
}) {
  const { name, state, rest, step } = time;
  // What's behind you is only its two lines.
  const over = rest?.state === 'done';
  return (
    <>
      <Line
        inner
        rail={<Bar inner part={!cook || state === 'done' ? 1 : 0} />}
        of={{ here: time.here && !(cook && step?.here) }}
        now={now}
        hereRef={cook?.hereRef}>
        <View accessible accessibilityRole="text">
          <Text variant="body-strong" tone={state === 'done' ? 'muted' : 'text'}>
            {name}
          </Text>
          <When of={time} now={now} />
        </View>
        {cook && step && state !== 'done' ? (
          <View className="pt-1.5">
            <Step is={step} cook={cook} side={INNER} gap={14} />
          </View>
        ) : null}
      </Line>
      {rest && !over ? (
        <Line inner rail={<Dots rest={rest} />} of={rest} now={now} hereRef={cook?.hereRef}>
          <View className="py-2.25">
            <Pause rest={rest} now={now} />
          </View>
        </Line>
      ) : last ? null : (
        <View className="h-3.5" />
      )}
    </>
  );
}

/** The rail at the left and what's beside it. */
function Line({
  rail,
  inner = false,
  of,
  now = 0,
  hereRef,
  children,
}: {
  rail: ReactNode;
  inner?: boolean;
  /** Whether you're here, and the timer that runs here. */
  of?: Marked;
  now?: number;
  hereRef?: Ref<HostInstance>;
  children: ReactNode;
}) {
  return (
    <View className={`flex-row ${inner ? 'gap-3.5' : 'gap-4'}`}>
      <View className={`items-center ${inner ? 'w-3' : 'w-3.5'}`}>{rail}</View>
      <View className="flex-1">
        {of ? (
          <Mark
            of={of}
            now={now}
            side={inner ? INNER : RAIL}
            gap={inner ? 14 : 16}
            innerRef={hereRef}
          />
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** Work: filled as far as it's done (`part`). */
const Bar = ({ part, inner = false }: { part: number; inner?: boolean }) => (
  <View className="flex-1 py-0.75">
    <View
      className={`flex-1 overflow-hidden rounded-full bg-background-strong ${inner ? 'w-1' : 'w-1.5'}`}>
      <View className="w-full bg-action" style={{ height: `${part * 100}%` }} />
    </View>
  </View>
);

/** A rest: dots, lit while it runs. As long as what's beside them, never longer. */
const Dots = ({ rest }: { rest: Rest }) => (
  <View className="my-0.5 w-0.5 flex-1">
    <View className="absolute inset-0 gap-1.25 overflow-hidden">
      {DOTS.map((n) => (
        <View
          key={n}
          className={`h-0.5 w-0.5 ${rest.state === 'now' ? 'bg-action' : 'bg-background-strong'}`}
        />
      ))}
    </View>
  </View>
);
/** As many as fit show: enough for the largest text. */
const DOTS = Array.from({ length: 12 }, (_, i) => i);

/** It starts at once: "now", not a minute no picker has. */
export const isNow = (start: number | undefined, now: number) =>
  start !== undefined && start < now + 60_000;

type Marked = { here?: boolean; timer?: CookTimer };
/** The ring's size, which is as wide as the dot's glow. */
const RING = 24;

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
      style={{ left: -gap - side / 2 - RING / 2 }}>
      {timer ? (
        <View
          // So that the rail doesn't run through it.
          className="items-center justify-center rounded-full bg-background"
          style={{ width: RING, height: RING }}>
          <View className="absolute inset-0">
            <Progress size={RING} stroke={2.5} part={partLeft(timer, now)} ink={ink} />
          </View>
          {here ? <View className="h-2.5 w-2.5 rounded-full bg-action" /> : null}
        </View>
      ) : (
        <View
          className="items-center justify-center rounded-full bg-action/18"
          style={{ width: RING, height: RING }}>
          <View className="h-3 w-3 rounded-full bg-action" />
        </View>
      )}
    </View>
  );
}

/** "Rest 45 min", or while it runs its ring and what's left. */
function Pause({ rest, now }: { rest: Rest; now: number }) {
  if (rest.timer) return <TimeLeft timer={rest.timer} now={now} here={rest.here} says="Rest" />;
  return (
    <Text accessibilityRole="text" tone={rest.state === 'done' ? 'subtle' : 'muted'}>
      {rest.words}
    </Text>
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
    <Text
      variant="body-strong"
      accessibilityRole="text"
      // Not the seconds: they'd be read again and again.
      accessibilityLabel={`${here ? 'You’re here. ' : ''}${line(ms <= 0 ? 'time’s up' : `${ms < 3_600_000 ? spoken : time} left${paused}`)}`}
      className="tabular-nums">
      {line(ms <= 0 ? 'time’s up' : `${time} left${paused}`)}
    </Text>
  );
}

/** A step's row, smaller than in the plain list: it's part of something here. */
function Step({ is, cook, side, gap }: { is: StepIn; cook: AsYouCook; side: number; gap: number }) {
  const done = is.state === 'done';
  const name = `Step ${is.number}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${done ? ', done' : ''}. ${cook.words(is.step)}`}
      accessibilityState={{ selected: Boolean(is.here) }}
      onPress={() => cook.onStep(is.step)}
      className="min-h-11 flex-row items-center gap-3 py-1.75">
      <Mark of={{ here: is.here }} now={cook.now} side={side} gap={gap} innerRef={cook.hereRef} />
      <StepRow
        picture={
          <View className="h-13.75 w-11 overflow-hidden rounded-sm bg-secondary">
            {cook.picture(is.step)}
          </View>
        }
        name={name}
        nameTone={is.here ? 'text' : 'muted'}
        end={done ? <Icon icon={Check} size={20} /> : null}>
        <Text numberOfLines={2} tone={done ? 'muted' : 'text'}>
          {cook.words(is.step)}
        </Text>
      </StepRow>
    </Pressable>
  );
}

const DayName = ({ children }: { children: string | null }) =>
  children ? (
    <Text variant="label" tone="muted" accessibilityRole="header" className="pb-3">
      {children}
    </Text>
  ) : null;
