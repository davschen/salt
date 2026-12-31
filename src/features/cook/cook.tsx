import { ChevronLeft, X } from 'lucide-react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Recipe } from '@/data';
import { postCook } from '@/lib/post-cook';
import { AddSheet } from '@/lib/add-drawer';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { chapters } from '@/lib/chapters';
import { momentIn } from '@/lib/comments';
import { CommentsSheet, type Write } from '@/lib/comments-sheet';
import { isLong, startBy, underWay, when } from '@/lib/cook-plan';
import { forgetCook, touchCook, updateCook, finishStep, useCooking } from '@/lib/cooks';
import { useCookJump } from '@/lib/open-cook';
import { useSafetyFlow } from '@/lib/safety-flow';
import { SafetyFlow } from '@/lib/safety-sheet';
import { hearTimers, isDone, seeTimer } from '@/lib/timers';
import { useSignedIn } from '@/lib/use-signed-in';
import {
  asking as questioned,
  FLOAT_GAP,
  haptic,
  NativeIconButton,
  OnVideo,
  toast,
  ToastHost,
} from '@/ui';

import { Finish } from './finish';
import { GrownPage, useFromButton } from './from-button';
import { Overview } from './overview';
import { ABOVE, BELOW, BUTTON, Steps, type StepsHandle } from './steps';
import { useNow } from './timer-pill';
import { useReady } from './use-ready';
import { bySoonest, TimersSheet } from './timers-sheet';

/** A finger down longer than this has left without a word (ms). */
const HELD = 10_000;

/**
 * Cook mode: the Overview (the whole recipe, and where you are in it), the steps one at a time,
 * then a page to show what you made next to the original (`Finish`). Where you
 * are is saved as you go (`@/lib/cooks`), until you finish or stop cooking.
 */
export function Cook({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const guard = useSignedIn(recipe.id);
  const insets = useSafeAreaInsets();
  const cooking = useCooking(recipe);
  // Sent here for one step (a notification, the bar): straight to it, not the Overview.
  const [view, setView] = useState<'overview' | 'steps' | 'done'>(() =>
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
  // The arrow comes and goes with the page, over the steps' own ✕.
  const { grown } = page.flight;
  const arrow = useAnimatedStyle(() => ({
    opacity: interpolate(grown.get(), [0.5, 1], [0, 1], 'clamp'),
  }));
  const timers = bySoonest(cooking?.timers ?? []);
  // Clock times, to the minute; a long recipe's plan moves on as you do.
  const ticking = useNow(timers.length > 0 || isLong(recipe.chapters));
  const now = Math.floor(ticking / 60_000) * 60_000;
  const time = useReady(recipe, cooking, now, behind);
  const { plan } = time;
  // The saved step, unless the recipe has lost it since. A start you missed closes the steps, also one you'd looked at.
  const at = time.missed === null ? steps.findIndex((s) => s.index === cooking?.step) : -1;
  /** What the page showed when it left: it doesn't change on its way. */
  const [left, setLeft] = useState({ cooking, at, behind, time });
  const toSteps = () => {
    setLeft({ cooking, at, behind, time });
    setBehind(true);
    setLeaving(true);
    setView('steps');
  };
  const serves = cooking?.serves ?? recipe.serves;
  const keep = (change: Parameters<typeof updateCook>[2]) =>
    updateCook(recipe.id, recipe.serves, change);
  const player = useRef<StepsHandle>(null);
  /** The steps open here, not on your place: a timer that's done. */
  const [opensOn, setOpensOn] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  /** Comments on a step, and whether they're up. */
  const [asking, setAsking] = useState<{
    number: number;
    moment: number;
    open: boolean;
    /** Ready to type, a new one or an answer. */
    write?: Write;
  } | null>(null);
  /** The first work done on a long recipe settles when it'll be ready: from then on that's this cook's own. */
  const onWork = () => {
    if (plan && !(underWay(cooking) && cooking.readyAt))
      keep(() => ({ readyAt: plan.ready, begins: time.begins }));
  };
  const nameOf = (position: number) =>
    steps.find((s) => s.index === position)?.name.toLowerCase() ?? '';
  const goTo = (step: number) => {
    setOpensOn(null);
    keep(() => ({ step: steps[step].index }));
    if (behind) player.current?.go(step, true);
    toSteps();
  };

  /** A step tapped in the Overview is only shown (owner, 2026-12-25), as with the arrows. */
  const lookAt = (step: number) => {
    if (behind) player.current?.go(step, true, true);
    else setOpensOn(step);
    toSteps();
  };

  /** Back to where you are, also when you'd only been looking at another. */
  const toMine = () => goTo(Math.max(0, at));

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

  /**
   * A timer that's done takes you to it, once (owner, 2026-12-24): from the video, the full screen, the Overview
   * or another step. Not under your finger, or while a sheet, a picker or a question is open.
   */
  const finger = useRef(0);
  const [picking, setPicking] = useState(false);
  const reporting = useSafetyFlow((s) => s.open);
  const { drawer, openDrawer } = useCalendarFlow();
  const over =
    sheet ||
    drawer ||
    asking?.open ||
    reporting ||
    (picking && view === 'overview') ||
    view === 'done';
  const due = timers.find((t) => isDone(t, ticking) && !t.seen);
  const touched = ({ nativeEvent }: GestureResponderEvent) => {
    finger.current = nativeEvent.touches.length ? Date.now() : 0;
  };
  const take = useEffectEvent(() => {
    if (!due || over || questioned() || Date.now() - finger.current < HELD) return;
    const step = steps.findIndex((s) => s.index === due.step);
    if (step < 0) return;
    if (view === 'overview') {
      if (page.flight.loose.scale.get() !== 1) return;
      if (behind) {
        if (!player.current?.show(step, true)) return;
      } else setOpensOn(step);
      toSteps();
    } else if (leaving || !player.current?.show(step)) return;
    seeTimer(recipe.id, due.id);
  });
  useEffect(() => {
    const id = setTimeout(() => take(), 0);
    return () => clearTimeout(id);
  }, [ticking]);

  /** Your place and the timers go; Undo brings both back. */
  const letGo = (says: string) => {
    haptic('commit');
    toast(says, { label: 'Undo', onPress: forgetCook(recipe.id) });
  };

  const finish = (photo?: string) => {
    // Only now is the cook over: that page can still go back to the steps.
    forgetCook(recipe.id);
    postCook(recipe.id, photo);
    onClose();
  };
  return (
    <View
      className="flex-1"
      // The first tap anywhere stops the alarm.
      onTouchStart={(e) => {
        touched(e);
        hearTimers();
      }}
      onTouchEnd={touched}
      onTouchCancel={touched}>
      <OnVideo>
        {view === 'steps' || (behind && view !== 'done') ? (
          <Steps
            recipe={recipe}
            steps={steps}
            ref={player}
            initial={opensOn ?? Math.max(0, at)}
            covered={view !== 'steps'}
            buttonless={view !== 'steps' || leaving}
            buttonWidth={page.width}
            cooking={cooking}
            timers={timers}
            plan={plan}
            minute={now}
            onComments={(step, paused, write) =>
              setAsking({
                number: step + 1,
                moment: momentIn(recipe.chapters, recipe.media.duration, steps[step].index, paused),
                ...{ open: true, write },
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
            onClose={onClose}
          />
        ) : null}
        {view === 'overview' || (leaving && view === 'steps') ? (
          <>
            <GrownPage
              by={page}
              place={{ left: 20, bottom: insets.bottom + BELOW, height: BUTTON, label: 'Overview' }}
              leaving={leaving}
              onLeave={behind ? toMine : undefined}
              onEscape={onClose}
              onLanded={() => setLeaving(false)}>
              {(drag) => (
                <Overview
                  recipe={recipe}
                  steps={steps}
                  {...(leaving
                    ? { cooking: left.cooking, current: left.at, when: left.time }
                    : { cooking, current: at, when: time })}
                  now={timers.length ? ticking : now}
                  serves={serves}
                  drag={{
                    ...drag,
                    onPanel: (open) => {
                      drag.onPanel(open);
                      setPicking(open);
                    },
                  }}
                  onStartNow={() => {
                    time.startNow();
                    goTo(0);
                  }}
                  onAdd={guard(() => {
                    haptic('success');
                    time.add();
                    const start = plan && startBy(plan);
                    if (start) toast(`On your calendar. We’ll remind you ${when(start, now)}`);
                  })}
                  onReschedule={() => time.missed && openDrawer(time.missed)}
                  onServes={(n) => keep(() => ({ serves: n }))}
                  onStep={goTo}
                  onLook={lookAt}
                  onStartOver={() => {
                    letGo('Started over');
                    // From the beginning: the steps you were at aren't behind it any more.
                    setBehind(false);
                  }}
                  onStop={() => {
                    letGo('Stopped cooking');
                    onClose();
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
                  onPress={toMine}
                />
              ) : (
                <NativeIconButton symbol="xmark" icon={X} label="Close" dark onPress={onClose} />
              )}
            </Reanimated.View>
          </>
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
          write={asking.write}
          open={asking.open}
          onClose={() => setAsking({ ...asking, open: false })}
        />
      ) : null}
      <SafetyFlow />
      <AddSheet />
      {/* The root's is under cook mode, which covers the whole phone. */}
      <ToastHost above={insets.bottom + 12 + 56 + FLOAT_GAP} />
    </View>
  );
}
