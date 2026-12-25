import { Minus, Plus } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View, type HostInstance } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { dayOf, logEvent, useStills, type Recipe } from '@/data';
import type { Chapter as Part } from '@/lib/chapters';
import { NOT_BEGUN, type Cooking } from '@/lib/cooks';
import { dayAndTime, dayHeading, nextQuarter, startBy } from '@/lib/cook-plan';
import { amount } from '@/lib/ingredients';
import { momentOn } from '@/lib/meals';
import { RecipeHero, Stretchy } from '@/lib/recipe-hero';
import { clock } from '@/lib/timers';
import { timelineOf } from '@/lib/stretches';
import { howLong } from '@/lib/timing';
import {
  Button,
  Divider,
  haptic,
  IconButton,
  IngredientLine,
  StepPicture,
  StepRow,
  Text,
  Thumb,
  Unroll,
  UnrollChevron,
  useUnroll,
} from '@/ui';

import type { DragWith } from './from-button';
import { HeadFade } from './head-fade';
import { PanelHost } from './panel';
import { StepTick } from './step-tick';
import { TimeButton } from './time-button';
import { isNow, Timeline } from './timeline';
import { TimerPill } from './timer-pill';
import { inside, type Ready } from './use-ready';

/**
 * The whole recipe on one screen, and where you are in it: what cook mode opens on. Before you
 * start, the intro plays at the top (silent until tapped); once cooking it's down to the title,
 * so the steps come first. Tapping a step goes to it. Its ✕ isn't in it: that stays while the page moves.
 */
export function Overview({
  recipe,
  steps,
  cooking,
  current,
  when: time,
  now,
  serves,
  drag,
  onServes,
  onStep,
  onLook,
  onStartNow,
  onAdd,
  onReschedule,
  onStartOver,
  onStop,
}: {
  recipe: Recipe;
  steps: Part[];
  cooking: Cooking | undefined;
  /** The step you're on (an index into `steps`), or -1 before you've started. */
  current: number;
  /** When it's ready and what to do when, for a recipe long enough to need it. */
  when: Ready;
  now: number;
  serves: number;
  /** Dragging the page down, back into its button. */
  drag: DragWith;
  onServes: (serves: number) => void;
  /** To a step, which is then yours. */
  onStep: (step: number) => void;
  /** Only shows one: your place stays. */
  onLook: (step: number) => void;
  /** Before its time: from now on instead. */
  onStartNow: () => void;
  /** On your calendar, at the time that's picked. */
  onAdd: () => void;
  /** You missed its start: the calendar's drawer, for another day. */
  onReschedule: () => void;
  onStartOver: () => void;
  onStop: () => void;
}) {
  const insets = useSafeAreaInsets();
  /** The video's height at the top, before you've started. */
  const [hero, setHero] = useState(400);
  const scroll = useSharedValue(0);
  const list = useAnimatedRef<Animated.ScrollView>();
  const unrolls = useUnroll(false, {
    ...{ floor: list, scroll },
    // It jumped open on the owner's phone three times: what that phone draws says whether it's over.
    onDone: (saw) => logEvent('info', 'unroll', saw.open ? 'opened' : 'closed', saw),
  });
  const { begin, move, end } = drag.pull;
  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: (e) => {
      begin(e.contentOffset.y);
    },
    onScroll: (e) => {
      scroll.set(e.contentOffset.y);
      move(e.contentOffset.y);
    },
    onEndDrag: (e) => {
      end(e.contentOffset.y);
    },
  });
  useAnimatedReaction(
    () => scroll.get() <= 0.5,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(drag.onTop, now);
    },
  );
  const { data: stills } = useStills(recipe.id);
  const started = current >= 0;
  // The intro's too: often that's where the whole list is.
  const ingredients = recipe.chapters.flatMap((c) => c.ingredients);
  const factor = serves / recipe.serves;
  const total = howLong(recipe.chapters);
  const timers = cooking?.timers ?? [];
  const { plan, limits, ready, instead } = time;
  const times = limits.find((l) => l.day === dayOf(new Date(ready)));
  const start = plan ? startBy(plan) : undefined;
  /** It doesn't start yet. */
  const later = !started && start !== undefined && start > now;
  const missed = time.missed !== null;
  const caption = missed
    ? 'Missed'
    : instead && Math.abs(ready - instead) >= 60_000
      ? `Instead of ${dayAndTime(instead, now)}`
      : time.onCalendar
        ? 'On your calendar'
        : !started && !later
          ? 'If you start now'
          : null;
  const onTimer = started && timers.some((t) => t.step === steps[current].index);

  const picture = (at: number) => (
    <Thumb
      poster={stills?.[at]}
      // The same address but for its token: each step's own place in the video.
      cacheKey={`still-${recipe.id}-${recipe.chapters[at].start}`}
    />
  );
  // One list: with rests it's the timeline, without them the plain steps.
  const timeline = timelineOf(recipe, plan, cooking ?? NOT_BEGUN);
  const rests = timeline.some((s) => !s.steps || s.times);
  // It opens where you are, when that's further down than you'd see.
  const { height } = useWindowDimensions();
  const body = useRef<HostInstance>(null);
  const hereRef = useRef<HostInstance>(null);
  const listTop = useRef(0);
  const [placed, setPlaced] = useState(false);
  const place = () => {
    if (placed || !started) return;
    setPlaced(true);
    const all = body.current;
    if (all)
      hereRef.current?.measureLayout(all, (_x, y) => {
        const at = listTop.current + y;
        if (at > height * 0.6) list.current?.scrollTo({ y: at - height * 0.35, animated: false });
      });
  };

  return (
    <View className="flex-1 bg-background">
      <PanelHost onOpen={drag.onPanel}>
        <GestureDetector gesture={drag.scrolls}>
          <Animated.ScrollView
            ref={list}
            onContentSizeChange={place}
            scrollEnabled={!drag.still}
            onScroll={onScroll}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never">
            {started ? (
              <View style={{ height: insets.top + 64 }} />
            ) : (
              <View onLayout={(e) => setHero(e.nativeEvent.layout.height)}>
                <Hero recipe={recipe} introEnd={steps[0].start} scroll={scroll} />
              </View>
            )}
            {/* Under the video as much air as in the new recipe's Overview. */}
            <View className={`gap-1 px-5 pb-3 ${started ? 'pt-4' : 'pt-6'}`}>
              <Text variant="title">{recipe.title}</Text>
              <Text tone="muted">
                {steps.length === 1 ? '1 step' : `${steps.length} steps`}
                {total ? ` · ${total}` : ''}
              </Text>
            </View>

            <View className="flex-row items-center gap-3 px-5 py-3">
              <Text className="flex-1">Serves</Text>
              <IconButton
                icon={Minus}
                label="Fewer servings"
                variant="secondary"
                iconSize={16}
                disabled={serves <= 1}
                onPress={() => onServes(Math.max(1, serves - 1))}
              />
              <Text variant="body-strong" className="w-6 text-center">
                {serves}
              </Text>
              <IconButton
                icon={Plus}
                label="More servings"
                variant="secondary"
                iconSize={16}
                onPress={() => onServes(serves + 1)}
              />
            </View>

            {ingredients.length ? (
              <>
                <Divider />
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: unrolls.open }}
                  accessibilityLabel={
                    ingredients.length === 1 ? '1 ingredient' : `${ingredients.length} ingredients`
                  }
                  onPress={() => {
                    haptic('select');
                    unrolls.toggle();
                  }}
                  className="min-h-14 flex-row items-center px-5">
                  <Text className="flex-1">
                    {ingredients.length === 1
                      ? '1 ingredient'
                      : `${ingredients.length} ingredients`}
                  </Text>
                  <UnrollChevron by={unrolls} />
                </Pressable>
                <Unroll by={unrolls}>
                  {ingredients.map((ing, i) => (
                    <View key={i} className="px-5">
                      <Divider strength="subtle" />
                      <IngredientLine name={ing.name} amount={amount(ing, factor)} />
                    </View>
                  ))}
                </Unroll>
              </>
            ) : null}

            {plan || missed ? (
              <>
                <Divider />
                <View className="min-h-15 flex-row items-center gap-2 px-5 py-3">
                  <View className="flex-1">
                    <Text>Ready</Text>
                    {caption ? (
                      <Text variant="caption" tone="muted">
                        {caption}
                      </Text>
                    ) : null}
                  </View>
                  {limits.length ? (
                    <TimeButton
                      mode="date"
                      label="Day"
                      says={dayHeading(ready, now)}
                      at={ready}
                      // One you missed stands on its own day, which may have no time left.
                      first={Math.min(momentOn(limits[0].day, 0), missed ? ready : Infinity)}
                      last={momentOn(limits[limits.length - 1].day, 24 * 60 - 1)}
                      onPick={time.pickDay}
                    />
                  ) : null}
                  <TimeButton
                    mode="time"
                    label="Ready at"
                    says={clock(ready)}
                    at={ready}
                    first={times?.first ?? (missed ? momentOn(dayOf(new Date(ready)), 0) : ready)}
                    last={
                      times?.last ??
                      (missed ? momentOn(dayOf(new Date(ready)), 23 * 60 + 45) : ready)
                    }
                    onPick={time.pick}
                  />
                </View>
              </>
            ) : null}

            <Divider />
            {rests ? (
              <View
                ref={body}
                collapsable={false}
                className="pt-5"
                onLayout={(e) => {
                  listTop.current = e.nativeEvent.layout.y;
                }}>
                <Timeline
                  stretches={timeline}
                  ready={plan?.ready}
                  edit={({ part }) =>
                    // With one time to start there's nothing to choose.
                    part && part.choices.length > 1 ? (
                      <TimeButton
                        mode="time"
                        label="Start at"
                        edge="left"
                        says={isNow(part.at, now) ? 'Now' : clock(part.at)}
                        at={nextQuarter(part.at)}
                        first={Math.min(...part.choices)}
                        last={Math.max(...part.choices)}
                        onPick={(at) =>
                          time.begin(
                            part.step,
                            inside(at, Math.min(...part.choices), Math.max(...part.choices)),
                          )
                        }
                      />
                    ) : null
                  }
                  now={now}
                  dim={missed}
                  cook={{
                    ...{ now, picture, hereRef, floor: list },
                    words: (at) => recipe.chapters[at].text,
                    onStep: started
                      ? (at) => onLook(steps.findIndex((s) => s.index === at))
                      : undefined,
                  }}
                />
              </View>
            ) : (
              steps.map((step, i) => {
                const done = cooking?.finished.includes(step.index) ?? false;
                const text = recipe.chapters[step.index]?.text;
                const timer = timers.find((t) => t.step === step.index);
                const here = started && i === current;
                const look = `flex-row items-center gap-3 px-5 py-2.5 ${here ? 'bg-secondary' : ''}`;
                const label = `${step.name}${done ? ', done' : ''}. ${text}`;
                const row = (
                  <StepRow
                    picture={
                      <StepPicture>
                        {picture(step.index)}
                        {done || missed ? <StepTick check={done} /> : null}
                      </StepPicture>
                    }
                    name={step.name}
                    nameTone={here ? 'text' : done || missed ? 'subtle' : 'muted'}
                    end={timer ? <TimerPill timer={timer} now={now} /> : null}>
                    <Text numberOfLines={2} tone={(done && !here) || missed ? 'subtle' : 'text'}>
                      {text}
                    </Text>
                  </StepRow>
                );
                return started ? (
                  <Pressable
                    key={step.key}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: here }}
                    onPress={() => onLook(i)}
                    className={look}>
                    {row}
                  </Pressable>
                ) : (
                  <View
                    key={step.key}
                    accessible
                    accessibilityRole="text"
                    accessibilityLabel={label}
                    className={look}>
                    {row}
                  </View>
                );
              })
            )}

            {started ? (
              <View className="gap-2.5 px-5 pt-6">
                <Button label="Start over" size="lg" variant="secondary" onPress={onStartOver} />
                <Button label="Stop cooking" size="lg" variant="danger" onPress={onStop} />
              </View>
            ) : null}
          </Animated.ScrollView>
        </GestureDetector>

        <HeadFade scroll={scroll} after={started ? 0 : hero} />
        <View
          className="border-t border-background-subtle px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}>
          {later || missed ? (
            <View className="flex-row gap-2">
              <Button
                size="lg"
                variant="secondary"
                className="flex-1"
                label="Start now"
                haptic="commit"
                onPress={onStartNow}
              />
              {/* On it already, nothing needs doing until it's time. */}
              {missed ? (
                <Button size="lg" className="flex-1" label="Reschedule" onPress={onReschedule} />
              ) : time.onCalendar ? null : (
                <Button size="lg" className="flex-1" label="Add to calendar" onPress={onAdd} />
              )}
            </View>
          ) : (
            <Button
              size="lg"
              label={
                onTimer
                  ? 'Back to timer'
                  : started
                    ? `Back to ${stepName(steps[current])}`
                    : `Go to ${stepName(steps[0])}`
              }
              onPress={() => onStep(started ? current : 0)}
            />
          )}
        </View>
      </PanelHost>
    </View>
  );
}

/** "step 3" in a sentence; a recipe that's all intro has one step without a number. */
const stepName = (step: Part) => (step.name === 'Intro' ? 'the step' : step.name.toLowerCase());

/** The intro on a loop; a still when the video has no intro. */
function Hero({
  recipe,
  introEnd,
  scroll,
}: {
  recipe: Recipe;
  introEnd: number;
  scroll: SharedValue<number>;
}) {
  if (recipe.intro && introEnd > 0)
    return <RecipeHero clip={recipe.media} until={introEnd} what="the intro" scroll={scroll} />;
  return (
    <View className="aspect-square w-full">
      <Stretchy scroll={scroll}>
        <Thumb poster={recipe.media.poster} />
      </Stretchy>
    </View>
  );
}
