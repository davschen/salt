import { ChevronLeft, X } from 'lucide-react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { View } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Recipe } from '@/data';
import { postCook } from '@/lib/post-cook';
import { chapters } from '@/lib/chapters';
import { momentIn } from '@/lib/comments';
import { CommentsSheet } from '@/lib/comments-sheet';
import { isLong, planFor, remindersOf } from '@/lib/cook-plan';
import { forgetCook, touchCook, updateCook, finishStep, useCooking } from '@/lib/cooks';
import { useCookJump } from '@/lib/open-cook';
import { SafetyFlow } from '@/lib/safety-sheet';
import { hearTimers } from '@/lib/timers';
import { FLOAT_GAP, haptic, NativeIconButton, OnVideo, toast, ToastHost } from '@/ui';

import { Finish } from './finish';
import { GrownPage, useFromButton } from './from-button';
import { Overview } from './overview';
import { ScheduleView } from './schedule-view';
import { ABOVE, CLOSE_SIZE, Steps, type StepsHandle } from './steps';
import { useNow } from './timer-pill';
import { bySoonest, TimersSheet } from './timers-sheet';

/**
 * Cook mode: the Overview (the whole recipe, and where you are in it), the steps one at a time,
 * then a page to show what you made next to the original (`Finish`). Where you
 * are is saved as you go (`@/lib/cooks`), until you finish or stop cooking.
 */
export function Cook({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cooking = useCooking(recipe);
  // Sent here for one step (a notification, the bar): straight to it, not the Overview.
  const [view, setView] = useState<'overview' | 'schedule' | 'steps' | 'done'>(() =>
    useCookJump.getState().to?.recipeId === recipe.id ? 'steps' : 'overview',
  );
  /** The steps stay where they are under the Overview, which grows out of its button and goes back in. */
  const [behind, setBehind] = useState(view === 'steps');
  const [leaving, setLeaving] = useState(false);
  const page = useFromButton(view === 'overview');
  // Opening and closing both count as being here (the Continue bar shows for hours after).
  useEffect(() => {
    touchCook(recipe.id);
    return () => touchCook(recipe.id);
  }, [recipe.id]);
  // Hands are messy: the screen stays on while cooking.
  useKeepAwake();

  const list = chapters(
    recipe.chapters.map((c) => c.start),
    recipe.media.duration,
    recipe.intro,
  );
  // Steps only; a recipe that is all intro cooks as one step.
  const steps = recipe.intro && list.length > 1 ? list.slice(1) : list;
  // The saved step, unless the recipe has lost it since.
  const at = steps.findIndex((s) => s.index === cooking?.step);
  /** What the page showed when it left: it doesn't change on its way. */
  const [left, setLeft] = useState({ cooking, at, behind });
  // The arrow comes and goes with the page, over the steps' own ✕.
  const { grown } = page.flight;
  const arrow = useAnimatedStyle(() => ({
    opacity: interpolate(grown.get(), [0.5, 1], [0, 1], 'clamp'),
  }));
  const toSteps = () => {
    setLeft({ cooking, at, behind });
    setBehind(true);
    setLeaving(true);
    setView('steps');
  };
  const serves = cooking?.serves ?? recipe.serves;
  const keep = (change: Parameters<typeof updateCook>[2]) =>
    updateCook(recipe.id, recipe.serves, change);
  const player = useRef<StepsHandle>(null);
  const [sheet, setSheet] = useState(false);
  /** Comments on a step, and whether they're up. */
  const [asking, setAsking] = useState<{ number: number; moment: number; open: boolean } | null>(
    null,
  );
  const timers = bySoonest(cooking?.timers ?? []);
  // Clock times, to the minute; a long recipe's plan moves on as you do.
  const ticking = useNow(timers.length > 0 || isLong(recipe.chapters));
  const now = Math.floor(ticking / 60_000) * 60_000;
  const plan = planFor(recipe, cooking, now);
  // What's next in an agreed schedule, kept up with what's been done.
  const reminders = cooking?.reminders && plan ? remindersOf(recipe, cooking, plan) : undefined;
  const upcoming = JSON.stringify(reminders);
  useEffect(() => {
    if (upcoming) updateCook(recipe.id, recipe.serves, () => ({ reminders: JSON.parse(upcoming) }));
  }, [recipe, upcoming]);
  /** The first work done on a long recipe settles when it'll be ready. */
  const onWork = () => {
    if (plan && !cooking?.readyAt) keep(() => ({ readyAt: plan.ready }));
  };
  const nameOf = (position: number) =>
    steps.find((s) => s.index === position)?.name.toLowerCase() ?? '';
  const goTo = (step: number) => {
    keep(() => ({ step: steps[step].index }));
    if (behind) player.current?.go(step, true);
    toSteps();
  };

  /** To a step from outside the player: on the steps it crossfades there, else it opens them. */
  const jump = (position: number) => {
    const step = steps.findIndex((s) => s.index === position);
    if (step < 0) return;
    if (view === 'steps') player.current?.go(step);
    else goTo(step);
  };
  const asked = useEffectEvent(() => {
    const { to } = useCookJump.getState();
    if (to?.recipeId !== recipe.id) return;
    useCookJump.setState({ to: null });
    setSheet(false);
    jump(to.step);
  });
  useEffect(() => {
    // Opened for a step: the player starts on it already.
    if (useCookJump.getState().to) useCookJump.setState({ to: null });
    return useCookJump.subscribe(() => asked());
  }, []);

  /** Your place and the timers go; Undo brings both back. */
  const letGo = (says: string) => {
    haptic('commit');
    toast(says, { label: 'Undo', onPress: forgetCook(recipe.id) });
  };

  const finish = (photo?: string) => {
    // Only now is the cook over: Done can still go back to the steps.
    forgetCook(recipe.id);
    postCook(recipe.id, photo);
    router.back();
  };
  return (
    <>
      <OnVideo>
        {view === 'steps' || (behind && view !== 'done') ? (
          <Steps
            recipe={recipe}
            steps={steps}
            ref={player}
            initial={Math.max(0, at)}
            covered={view !== 'steps'}
            buttonless={view !== 'steps' || leaving}
            buttonWidth={page.width}
            cooking={cooking}
            timers={timers}
            plan={plan}
            minute={now}
            onComments={(paused) =>
              setAsking({
                number: Math.max(0, at) + 1,
                moment: momentIn(
                  recipe.chapters,
                  recipe.media.duration,
                  steps[Math.max(0, at)].index,
                  paused,
                ),
                open: true,
              })
            }
            onTimers={() => {
              hearTimers();
              setSheet(true);
            }}
            factor={serves / recipe.serves}
            onStep={(step) => keep(() => ({ step: steps[step].index }))}
            onWork={onWork}
            onFinished={(step) => keep((c) => finishStep(c, steps[step].index))}
            onOverview={() => {
              page.reset();
              setLeaving(false);
              setView('overview');
            }}
            onDone={() => setView('done')}
            onClose={() => router.back()}
          />
        ) : null}
        {view === 'overview' || (leaving && view === 'steps') ? (
          <>
            <GrownPage
              by={page}
              place={{ right: 20, top: insets.top + ABOVE, height: CLOSE_SIZE, label: 'Overview' }}
              leaving={leaving}
              onLeave={behind ? toSteps : undefined}
              onLanded={() => setLeaving(false)}>
              {(drag) => (
                <Overview
                  recipe={recipe}
                  steps={steps}
                  {...(leaving
                    ? { cooking: left.cooking, current: left.at }
                    : { cooking, current: at })}
                  plan={plan}
                  now={timers.length ? ticking : now}
                  serves={serves}
                  drag={drag}
                  onSchedule={() => setView('schedule')}
                  onServes={(n) => keep(() => ({ serves: n }))}
                  onStep={goTo}
                  onStartOver={() => {
                    letGo('Started over');
                    // From the beginning: the steps you were at aren't behind it any more.
                    setBehind(false);
                  }}
                  onStop={() => {
                    letGo('Stopped cooking');
                    router.back();
                  }}
                />
              )}
            </GrownPage>
            {/* Back to the step behind it. As cook mode's first page it closes that, like the steps' own ✕. */}
            <Reanimated.View
              pointerEvents={leaving ? 'none' : 'auto'}
              aria-hidden={leaving}
              className="absolute left-5"
              style={[
                { top: insets.top + ABOVE },
                (leaving ? left.behind : behind) ? arrow : null,
              ]}>
              {(leaving ? left.behind : behind) ? (
                <NativeIconButton
                  symbol="chevron.left"
                  icon={ChevronLeft}
                  label={`Back to ${nameOf(steps[Math.max(0, at)].index)}`}
                  dark
                  onPress={toSteps}
                />
              ) : (
                <NativeIconButton
                  symbol="xmark"
                  icon={X}
                  label="Close"
                  dark
                  onPress={() => router.back()}
                />
              )}
            </Reanimated.View>
          </>
        ) : view === 'schedule' ? (
          <View className="absolute inset-0">
            <ScheduleView
              recipe={recipe}
              cooking={cooking}
              now={now}
              onClose={() => setView('overview')}
              onAgree={(readyAt, begins) => {
                // The effect above fills in the reminder.
                keep(() => ({ readyAt, begins, reminders: [] }));
                setView('overview');
              }}
            />
          </View>
        ) : view === 'done' ? (
          <Finish
            recipe={recipe}
            onPost={finish}
            onBack={() => {
              setLeaving(false);
              setView('steps');
            }}
          />
        ) : null}
      </OnVideo>
      {/* Sheets follow the app theme, so this one sits outside OnVideo. */}
      <TimersSheet
        recipeId={recipe.id}
        timers={timers}
        stepName={nameOf}
        open={sheet && timers.length > 0}
        onClose={() => setSheet(false)}
        onStep={(position) => {
          setSheet(false);
          jump(position);
        }}
      />
      {asking ? (
        <CommentsSheet
          recipeId={recipe.id}
          step={asking}
          open={asking.open}
          onClose={() => setAsking({ ...asking, open: false })}
        />
      ) : null}
      <SafetyFlow />
      {/* The root's is under cook mode, which covers the whole phone. */}
      <ToastHost above={insets.bottom + 12 + 56 + FLOAT_GAP} />
    </>
  );
}
