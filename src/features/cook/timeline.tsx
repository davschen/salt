import { Check } from 'lucide-react-native';
import { Fragment, useState, type ReactNode, type Ref } from 'react';
import { Pressable, View, type HostInstance } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { dayHeading, sameDay } from '@/lib/cook-plan';
import type { CookTimer } from '@/lib/cooks';
import type { Rest, StepIn, Stretch, Time } from '@/lib/stretches';
import { clock, left } from '@/lib/timers';
import { duration } from '@/lib/timing';
import { haptic, Icon, StepRow, Text } from '@/ui';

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
  /** Beside a stretch whose start can move. */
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
            {s.here ? <Dot side={RAIL} gap={16 - 30} innerRef={cook?.hereRef} /> : null}
            <Pause rest={s} now={now} />
          </View>
        ) : (
          <Fragment key={i}>
            <DayName>{heading(i, at(s))}</DayName>
            {s.steps ? (
              <Work stretch={s} now={now} cook={cook} edit={edit?.(s)} />
            ) : (
              <Line rail={<Dots rest={s} />} here={s.here} hereRef={cook?.hereRef}>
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
}: {
  of: Pick<Stretch & Time, 'state' | 'start' | 'doneAt' | 'follows' | 'timer'>;
  now: number;
}) {
  if (of.timer) return <TimeLeft timer={of.timer} now={now} />;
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
  const all = !folds || opened;
  const done = times ? times.filter((t) => t.state === 'done').length / times.length : 0;
  const part = !cook || state === 'done' ? 1 : done;
  const head = (
    <View className="flex-row gap-2">
      <View accessible={!folds} accessibilityRole={folds ? undefined : 'text'} className="flex-1">
        <Text variant="body-strong" tone={folds ? 'muted' : 'text'}>
          {words}
        </Text>
        {/* With a section for each time, those say when. */}
        {times && !folds ? null : <When of={stretch} now={now} />}
      </View>
      {edit}
    </View>
  );
  const inStep = steps.some((s) => s.here) || times?.some((t) => t.here || t.rest?.here);
  return (
    <Line rail={<Bar part={part} />} here={here && !(cook && inStep)} hereRef={cook?.hereRef}>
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
      {cook && all && steps.length ? (
        <View className="pt-2">
          {steps.map((s) => (
            <Step key={s.step} is={s} cook={cook} side={RAIL} gap={16} />
          ))}
        </View>
      ) : null}
      {times && all ? (
        <View className="pt-3.5 pb-1">
          {times.map((t, i) => (
            <Once key={i} time={t} last={i === times.length - 1} now={now} cook={cook} />
          ))}
        </View>
      ) : null}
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
        here={time.here && !(cook && step?.here)}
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
        <Line inner rail={<Dots rest={rest} />} here={rest.here} hereRef={cook?.hereRef}>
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
  here,
  hereRef,
  children,
}: {
  rail: ReactNode;
  inner?: boolean;
  here?: boolean;
  hereRef?: Ref<HostInstance>;
  children: ReactNode;
}) {
  return (
    <View className={`flex-row ${inner ? 'gap-3.5' : 'gap-4'}`}>
      <View className={`items-center ${inner ? 'w-3' : 'w-3.5'}`}>{rail}</View>
      <View className="flex-1">
        {here ? <Dot side={inner ? INNER : RAIL} gap={inner ? 14 : 16} innerRef={hereRef} /> : null}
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

/** Where you are, on the rail beside what it's in (`side` wide, `gap` away). */
function Dot({ side, gap, innerRef }: { side: number; gap: number; innerRef?: Ref<HostInstance> }) {
  return (
    <View
      ref={innerRef}
      // iOS leaves out a view with nothing to draw, and then it can't be found.
      collapsable={false}
      pointerEvents="none"
      accessible
      accessibilityLabel="You’re here"
      className="absolute inset-y-0 justify-center"
      style={{ left: -gap - side / 2 - 11 }}>
      <View className="h-5.5 w-5.5 items-center justify-center rounded-full bg-action/18">
        <View className="h-3 w-3 rounded-full bg-action" />
      </View>
    </View>
  );
}

/** "Rest 45 min", or while it runs its ring and what's left. */
function Pause({ rest, now }: { rest: Rest; now: number }) {
  if (rest.timer) return <TimeLeft timer={rest.timer} now={now} says="Rest" />;
  return (
    <Text accessibilityRole="text" tone={rest.state === 'done' ? 'subtle' : 'muted'}>
      {rest.words}
    </Text>
  );
}

function TimeLeft({ timer, now, says }: { timer: CookTimer; now: number; says?: string }) {
  const ink = useCSSVariable('--color-text') as string;
  const ms = left(timer, now);
  const minutes = Math.floor(ms / 60_000);
  const seconds = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const time =
    ms <= 0
      ? 'time’s up'
      : `${ms < 3_600_000 ? `${minutes}:${seconds}` : duration(ms / 1000)} left${timer.paused === undefined ? '' : ', paused'}`;
  return (
    <View accessible accessibilityRole="text" className="flex-row items-center gap-2.5">
      <Progress size={24} stroke={2.5} part={partLeft(timer, now)} ink={ink} />
      <Text variant="body-strong" className="flex-1 tabular-nums">
        {says ? `${says}, ${time}` : time[0].toUpperCase() + time.slice(1)}
      </Text>
    </View>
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
      {is.here ? <Dot side={side} gap={gap} innerRef={cook.hereRef} /> : null}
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
