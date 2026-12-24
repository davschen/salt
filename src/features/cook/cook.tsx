import * as ImagePicker from 'expo-image-picker';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMarkCooked, useMe, type Recipe } from '@/data';
import { chapters } from '@/lib/chapters';
import { isLong, planFor, remindersOf } from '@/lib/cook-plan';
import { forgetCook, touchCook, updateCook, useCooking, withItem } from '@/lib/cooks';
import { useCookJump } from '@/lib/open-cook';
import { hearTimers } from '@/lib/timers';
import { Button, haptic, OnVideo, Text, toast, ToastHost } from '@/ui';

import { Overview } from './overview';
import { ScheduleView } from './schedule-view';
import { Steps, type StepsHandle } from './steps';
import { useNow } from './timer-pill';
import { bySoonest, TimersSheet } from './timers-sheet';

/**
 * Cook mode: the Overview (the whole recipe, and where you are in it), the steps one at a time,
 * then a finish view that records the cook and offers to add a photo of what you made. Where you
 * are is saved as you go (`@/lib/cooks`), until you finish or stop cooking.
 */
export function Cook({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const markCooked = useMarkCooked();
  const name = useMe((m) => m.name);
  const cooking = useCooking(recipe);
  // Sent here for one step (a notification, the bar): straight to it, not the Overview.
  const [view, setView] = useState<'overview' | 'schedule' | 'steps' | 'done'>(() =>
    useCookJump.getState().to?.recipeId === recipe.id ? 'steps' : 'overview',
  );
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
  const serves = cooking?.serves ?? recipe.serves;
  const keep = (change: Parameters<typeof updateCook>[2]) =>
    updateCook(recipe.id, recipe.serves, change);
  const player = useRef<StepsHandle>(null);
  const [sheet, setSheet] = useState(false);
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
    setView('steps');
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

  const finish = (photo: boolean) => {
    // Only now is the cook over: Done can still go back to the steps.
    forgetCook(recipe.id);
    markCooked.mutate({ recipeId: recipe.id, name, photo });
    router.back();
  };
  const addPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
    finish(!result.canceled);
  };

  return (
    <>
      <OnVideo>
        {view === 'overview' ? (
          <Overview
            recipe={recipe}
            steps={steps}
            cooking={cooking}
            current={at}
            plan={plan}
            now={timers.length ? ticking : now}
            serves={serves}
            onSchedule={() => setView('schedule')}
            onServes={(n) => keep(() => ({ serves: n }))}
            onStep={goTo}
            onClose={() => router.back()}
            onStartOver={() => letGo('Started over')}
            onStop={() => {
              letGo('Stopped cooking');
              router.back();
            }}
          />
        ) : view === 'schedule' ? (
          <ScheduleView
            recipe={recipe}
            cooking={cooking}
            now={now}
            onClose={() => setView('overview')}
            onAgree={(readyAt, pins) => {
              // The effect above fills in the reminders.
              keep(() => ({ readyAt, pins, reminders: [] }));
              setView('overview');
            }}
          />
        ) : view === 'steps' ? (
          <Steps
            recipe={recipe}
            steps={steps}
            ref={player}
            initial={Math.max(0, at)}
            cooking={cooking}
            timers={timers}
            onTimers={() => {
              hearTimers();
              setSheet(true);
            }}
            factor={serves / recipe.serves}
            onStep={(step) => keep(() => ({ step: steps[step].index }))}
            onWork={onWork}
            onFinished={(step) =>
              keep((c) => ({ finished: withItem(c.finished, steps[step].index) }))
            }
            onOverview={() => setView('overview')}
            onDone={() => setView('done')}
            onClose={() => router.back()}
          />
        ) : (
          <View
            className="flex-1 justify-center gap-5 bg-background px-5"
            style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }}>
            <Text variant="display">Nice.</Text>
            <Text tone="muted">Add a photo of what you made? It shows first on the recipe.</Text>
            <Button size="lg" label="Add a photo" icon={Camera} onPress={addPhoto} />
            <Button size="lg" variant="secondary" label="Skip" onPress={() => finish(false)} />
            <Button
              size="lg"
              variant="secondary"
              label="Back to steps"
              onPress={() => setView('steps')}
            />
          </View>
        )}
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
      {/* The root's is under cook mode, which covers the whole phone. */}
      <ToastHost above={88} />
    </>
  );
}
