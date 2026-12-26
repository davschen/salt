import {
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { Animated, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { canWatch, useComments, useMe, useStills, type Recipe } from '@/data';
import { timecode, type Chapter as Part } from '@/lib/chapters';
import { countOf } from '@/lib/repeats';
import { stretchName, timelineOf, waitOf } from '@/lib/stretches';
import type { Cooking, CookTimer } from '@/lib/cooks';
import type { Write } from '@/lib/comments-sheet';
import { amount } from '@/lib/ingredients';
import type { Schedule } from '@/lib/schedule';
import { useMuted } from '@/lib/sound';
import {
  clock,
  finishRound,
  doneLine,
  hearTimers,
  isDone,
  left,
  meanwhile,
  nextStep,
  pauseTimer,
  resumeTimer,
  startTimer,
  nextWhen,
  timeLeft,
  waitVerb,
} from '@/lib/timers';
import { shapeOf } from '@/lib/recipe-layer';
import { duration } from '@/lib/timing';
import { useClip } from '@/lib/use-clip';
import { useSignedIn } from '@/lib/use-signed-in';
import {
  ask,
  Badge,
  BarFade,
  Button,
  ChapterBar,
  Divider,
  haptic,
  Icon,
  IconButton,
  IngredientLine,
  NativeIconButton,
  PlayBadge,
  StepRow,
  Thumb,
  Swap,
  Text,
  useReducedMotion,
  Video,
} from '@/ui';

import { Arrows } from './arrows';
import { ARROWS } from './arrows-types';
import { OnFullScreen, StepVideo, useFullScreen } from './full-screen';
import { Talk } from './talk';
import { DonePanel } from './done-panel';
import { partLeft, Progress, TimerPill, useNow, useTimerColors } from './timer-pill';
import { FADE, RING, THUMB, TIME } from './video-size';

/** Between the two: a soft landing, no bounce (the words below move with the card). */
const SWAP = { mass: 1, damping: 30, stiffness: 240, overshootClamping: true };

/** The close button's height: iOS's own large glass circle, or our stand-in for it. */
export const CLOSE_SIZE = Platform.OS === 'ios' ? 46 : 36;
/** Round the header and the buttons (`Button size="lg"`), to the edges and the card. */
export const ABOVE = 8;
/** The buttons at the bottom, `size="lg"`. */
export const BUTTON = 56;
const UNDER_HEADER = 16;
export const BELOW = 12;

/** The video's two players take turns, so a step change can crossfade between them. */
type Slot = 'a' | 'b';

/** `unseen`: under the Overview, so there's nothing to watch change. */
export type StepsHandle = {
  /** `looks`: only to see it, your place stays. */
  go: (step: number, unseen?: boolean, looks?: boolean) => void;
  /** To a timer that's done; your place stays. False: not now, the video is in your hand. */
  show: (step: number, unseen?: boolean) => boolean;
};

/** The big button under a finished timer takes no taps this long: you may have been about to tap something else. */
const CALM = 500;

/** A step plays this often, then waits at its first frame until you tap it (owner, 2026-12-24). */
const PLAYS = 2;

/** The steps, one at a time, each playing its own part of the video. */
export function Steps({
  ref,
  recipe,
  steps,
  initial,
  covered,
  buttonless,
  buttonWidth,
  cooking,
  timers,
  plan,
  minute,
  factor,
  onStep,
  onWork,
  onFinished,
  onTimers,
  onComments,
  onOverview,
  onDone,
  onClose,
}: {
  /** Lets the Timers sheet, which sits outside, move to a step. */
  ref?: Ref<StepsHandle>;
  recipe: Recipe;
  steps: Part[];
  /** The step to open on (an index into `steps`). */
  initial: number;
  /** The Overview is over it: the video stands still, and nothing here is there to use. */
  covered: boolean;
  /** The Overview is out of its button, which is only its place then. */
  buttonless: boolean;
  /** Says how wide that button is. */
  buttonWidth: SharedValue<number>;
  cooking: Cooking | undefined;
  /** Every timer of this cook, soonest first. */
  timers: CookTimer[];
  /** A long recipe's: when a night's rest is over. */
  plan: Schedule | null;
  /** The time to the minute, which goes on without a timer too. */
  minute: number;
  /** Servings you're cooking for over the recipe's own: scales every amount. */
  factor: number;
  onStep: (step: number) => void;
  /** Something is about to be marked done, or a timer started. */
  onWork: () => void;
  /** "Finish step 5" or "Finish cooking" was tapped on this step. */
  onFinished: (step: number) => void;
  /** Opens the comments on this step; `paused`: where the video stands still, if you stopped it on something. */
  onComments: (step: number, paused: number | undefined, write?: Write) => void;
  /** Opens the Timers sheet. */
  onTimers: () => void;
  onOverview: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  // The video or timer card, square: the screen's width, less 20 either side.
  const { width } = useWindowDimensions();
  const card = width - 40;
  const top = insets.top + ABOVE + CLOSE_SIZE + UNDER_HEADER;
  const lastStep = steps.length - 1;
  const [step, setStep] = useState(initial);
  const rangeOf = (i: number): [number, number] => [steps[i].start, steps[i].end];

  // Two players over the same video. The front one plays the current step; the back one waits,
  // paused, at the next step, so going on crossfades at once (going back waits a beat for its seek).
  const [slots, setSlots] = useState({
    a: initial,
    b: Math.min(initial + 1, lastStep),
    front: 'a' as Slot,
  });
  const [muted, toggleMuted] = useMuted('cooking');
  // The time under the video counts whole seconds; the chapter bar follows the clock by itself.
  /** A step that waits, or is done waiting, opens on its timer: its video stands still. */
  const [plays] = useState(() => !timers.some((t) => t.step === steps[initial].index));
  const secondsInto = (i: number) => (t: number) => Math.floor(t - steps[i].start);
  // Only the front player is heard, so a step fading out doesn't talk over the next.
  const clipA = useClip(recipe.media, {
    autoplay: plays,
    plays: PLAYS,
    range: rangeOf(slots.a),
    redraw: secondsInto(slots.a),
    muted: muted || slots.front !== 'a',
  });
  const clipB = useClip(recipe.media, {
    plays: PLAYS,
    range: rangeOf(slots.b),
    redraw: secondsInto(slots.b),
    muted: muted || slots.front !== 'b',
  });
  const front = slots.front === 'a' ? clipA : clipB;
  const back = slots.front === 'a' ? clipB : clipA;
  // 0 shows player a, 1 shows player b (it sits on top).
  const [fade] = useState(() => new Animated.Value(0));
  const still = useReducedMotion();

  // While a step waits its timer takes the video's place; the small video opens it up again.
  const [enlarged, setEnlarged] = useState(false);

  // Going on and back: the video crossfades to the new step while the words swap (see Swap).
  const [unseenSwaps, setUnseenSwaps] = useState(0);
  const go = (to: number, unseen = false, looks = false) => {
    // Where you are is kept, unless you're only looking.
    if (!looks) onStep(to);
    // Already here (its row in the Timers sheet): back from the big video to its timer.
    if (to === step) return setEnlarged(false);
    const was = front;
    const next: Slot = slots.front === 'a' ? 'b' : 'a';
    // The other player becomes the front at once (a quick second tap just turns back again).
    setStep(to);
    setEnlarged(false);
    setSlots((s) => ({ ...s, [next]: to, front: next }));
    // Always from the very start of the step, wherever that player last stopped.
    back.seek(steps[to].start);
    // A step with a timer shows that; its video stays still.
    if (!timers.some((t) => t.step === steps[to].index)) back.play();
    const target = next === 'b' ? 1 : 0;
    // Once the new step shows, the old player pauses and waits at the step after it.
    const settle = ({ finished }: { finished: boolean }) => {
      if (!finished) return;
      was.pause();
      setSlots((s) =>
        s.front === next ? { ...s, [next === 'a' ? 'b' : 'a']: Math.min(to + 1, lastStep) } : s,
      );
    };
    if (unseen) setUnseenSwaps((n) => n + 1);
    if (still || unseen) {
      fade.setValue(target);
      settle({ finished: true });
    } else
      Animated.timing(fade, {
        toValue: target,
        duration: 320,
        delay: 80,
        useNativeDriver: true,
      }).start(settle);
  };
  /** The arrows only look: nothing is done by it, and your place stays. */
  const look = (to: number) => {
    hearTimers();
    go(to, false, true);
  };
  const large = useFullScreen();

  // The step's timing: how many rounds are behind you, and its timer if one is on.
  const { chapters } = recipe;
  const { data: stills } = useStills(recipe.id);
  /** What covers a player until it's at its step. */
  const stillOf = (i: number) => ({
    poster: stills?.[steps[i].index],
    posterKey: `still-${recipe.id}-${steps[i].start}`,
  });
  const { data: comments = [] } = useComments(recipe.id);
  const me = useMe();
  const router = useRouter();
  const guard = useSignedIn(recipe.id);
  const yours = Boolean(me.id) && recipe.creator.id === me.id;
  const mayWrite = canWatch(recipe, me);
  const first = steps[0].index;
  const at = steps[step].index;
  const timing = chapters[at].timing;
  const rounds = timing?.rounds ?? [];
  const round = cooking?.rounds[at] ?? 0;
  const timer = timers.find((t) => t.step === at);
  const now = useNow(timers.length > 0);
  const rang = timer ? left(timer, now) <= 0 : false;
  /** What the wait is: heat is what it says, the rest is a rest. */
  const waits = waitVerb(chapters[at]);
  const waiting = Boolean(timer) && !rang;
  /** Its timer is in the video's place, running or done. */
  const small = Boolean(timer) && !enlarged;
  /** The timer's done, and its view says so. */
  const done = rang && small;
  useImperativeHandle(ref, () => ({
    go: (to, unseen, looks) => go(to, unseen, looks),
    show: (to, unseen) => {
      // One that's done already, before you: that first.
      if (done && timer?.seen && !covered && to !== step) return false;
      const held = front.scrubbing || large.state === 'leaving';
      if (held || large.flight.loose.scale.get() !== 1) return false;
      large.close();
      go(to, unseen, true);
      return true;
    },
  }));
  const others = timers.filter((t) => t !== timer);
  // Under the big video this step's own timer is a pill too, always first: the way back to it.
  const own = enlarged ? timer : undefined;
  const pills = [...(own ? [own] : []), ...others];
  /** Another one that's done: where you go from here. */
  const other = others.find((t) => isDone(t, now));

  /** What this step's wait is for, in the schedule's words. */
  const waitFor = waitOf(recipe, plan, cooking, timer ? now : minute, at);
  /** "Fold 3 of 4". */
  const count = countOf(chapters, first, { step: at, round });
  /** The stretch it's in: "Mix and knead". */
  const within = stretchName(timelineOf(recipe, plan, cooking), at);
  /** Your place, and whether the arrows have taken you away from it. */
  const mine = steps.findIndex((s) => s.index === cooking?.step);
  const looking = mine >= 0 && mine !== step;
  /** Your place, if a timer that's done has taken you away from it, or the arrows have. */
  const place = looking && !cooking?.finished.includes(steps[mine].index) ? mine : undefined;
  const target = nextStep(chapters, cooking, at, first);
  // The arrows look around; this marks your step done and moves you on, and says so (owner, 2026-12-24).
  const nextLabel =
    target === null && !other && place === undefined
      ? 'Finish cooking'
      : !cooking?.finished.includes(at)
        ? `Finish ${steps[step].name.toLowerCase()}`
        : target === null || timers.some((t) => t.step === target)
          ? 'Back to timer'
          : `Go to ${steps[target - first].name.toLowerCase()}`;
  /** Until when the big button takes no taps. */
  const calm = useRef(0);
  useEffect(() => {
    if (done) calm.current = Date.now() + CALM;
  }, [done, at]);
  const goNext = () => {
    onWork();
    onFinished(step);
    // The next timer that's done, then back to your place.
    if (other) go(other.step - first, false, place !== undefined);
    else if (place !== undefined) go(place);
    else if (target === null) onDone();
    else go(target - first);
  };
  /** This round is over: the next one, or the next step. */
  const endRound = () => {
    if (Date.now() < calm.current) return;
    onWork();
    hearTimers();
    setEnlarged(false);
    finishRound(recipe.id, at, rounds.length);
    if (round + 1 >= rounds.length) return goNext();
    // Now you're at this one.
    if (looking) onStep(step);
    front.seek(steps[step].start);
    front.play();
  };
  const moreLabel =
    round + 1 < rounds.length ? `${timing?.verb} ${round + 2} of ${rounds.length}` : nextLabel;
  const { wait = 0 } = rounds[round] ?? {};
  const start = () => {
    onWork();
    setEnlarged(false);
    front.pause();
    const of = { step: at, round, label: timing!.label };
    startTimer(recipe.id, {
      ...of,
      // As the schedule has it: a long rest ends when that goes on, not to the minute the recipe says.
      ms: waitOf(recipe, plan, cooking, Date.now(), at)?.ms ?? wait * 1000,
      notice: {
        title: doneLine(of, chapters, first),
        body: `${recipe.title}, ${steps[step].name.toLowerCase()}`,
      },
    });
  };
  // The swap between the two: one value moves the video and what's on top.
  const swap = useSharedValue(small ? 1 : 0);
  useEffect(() => {
    const to = small ? 1 : 0;
    swap.set(still ? to : withSpring(to, SWAP));
  }, [small, still, swap]);
  // A finished timer has no video with it.
  const gone = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    const to = done ? 1 : 0;
    gone.set(still ? to : withTiming(to, { duration: 200 }));
  }, [done, still, gone]);
  const panel = useAnimatedStyle(() => ({ opacity: swap.get() }));
  const corner = useAnimatedStyle(() => ({ opacity: Math.max(0, swap.get() * 4 - 3) }));
  const { grown } = large.flight;
  // What's on the video makes room for the timer, and for the full screen.
  const controls = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - swap.get() * 2) * Math.max(0, 1 - grown.get() * 4),
  }));
  const { scrubbing } = front;
  const aside = useSharedValue(0);
  useEffect(() => {
    aside.set(withTiming(scrubbing ? 1 : 0, { duration: 150 }));
  }, [scrubbing, aside]);
  const overBar = useAnimatedStyle(() => ({ opacity: 1 - aside.get() }));
  const [shape, setShape] = useState(9 / 16);
  useEffect(() => {
    let live = true;
    void shapeOf(recipe, null).then((is) => live && setShape(is));
    return () => {
      live = false;
    };
  }, [recipe]);

  // Under the Overview the video stands still.
  const hold = useEffectEvent((on: boolean) => {
    if (on || !small) front.freeze(on);
  });
  const wasCovered = useRef(false);
  useEffect(() => {
    if (covered !== wasCovered.current) hold(covered);
    wasCovered.current = covered;
  }, [covered]);

  // Done: the video makes way for that.
  const stop = useEffectEvent(() => front.pause());
  useEffect(() => {
    if (done) stop();
  }, [done]);

  const sound = (
    <IconButton
      icon={muted ? VolumeX : Volume2}
      label={muted ? 'Unmute' : 'Mute'}
      variant="glass"
      haptic="select"
      onPress={toggleMuted}
    />
  );
  // Under the full screen or the Overview nothing is there for a screen reader.
  const hidden = large.full || covered;
  const under = { 'aria-hidden': hidden };

  return (
    <View className="flex-1 bg-background" onAccessibilityEscape={onClose}>
      <View
        {...under}
        className="flex-1"
        style={{ paddingTop: insets.top + ABOVE, paddingBottom: insets.bottom + BELOW }}>
        <View className="flex-row items-center px-5" style={{ height: CLOSE_SIZE }}>
          <NativeIconButton symbol="xmark" icon={X} label="Close" dark onPress={onClose} />
          <View className="flex-1" />
          <Arrows
            canBack={step > 0}
            canForward={step < lastStep}
            onBack={() => look(step - 1)}
            onForward={() => look(step + 1)}
          />
          {/* Centred on the phone, whatever the buttons' widths. */}
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <Text
              variant="label"
              tone="muted"
              numberOfLines={2}
              className="text-center"
              // Clear of the arrows, the wider of the two.
              style={{ maxWidth: width - 2 * (20 + ARROWS.width + 12) }}>
              {within}
            </Text>
          </View>
        </View>

        <Reanimated.View
          testID="cook-card"
          // Sized outright: from an aspect ratio alone, iOS made it narrower than the screen's padding.
          style={{ width: card, height: card, marginTop: UNDER_HEADER }}
          className="self-center overflow-hidden rounded-lg bg-secondary">
          {/* Under the video, which covers it as it grows. */}
          {timer ? (
            <Reanimated.View
              className="absolute inset-0"
              style={panel}
              pointerEvents={small ? 'auto' : 'none'}
              accessibilityElementsHidden={!small}
              importantForAccessibility={small ? 'auto' : 'no-hide-descendants'}>
              {rang ? (
                <DonePanel
                  key={timer.id}
                  recipeId={recipe.id}
                  {...{ timer, now }}
                  size={card}
                  title={waits}
                />
              ) : (
                <WaitPanel
                  recipeId={recipe.id}
                  timer={timer}
                  now={now}
                  size={card}
                  title={waits}
                  then={waitFor?.then}
                />
              )}
            </Reanimated.View>
          ) : null}
        </Reanimated.View>

        {/* The step's words; they swap with a blur and a slide as you go. */}
        <View className="flex-1">
          <Swap
            // Under the Overview the words change without their swap.
            key={unseenSwaps}
            className="flex-1"
            fill
            value={step}
            render={(i) => {
              const chapter = recipe.chapters[steps[i].index];
              return (
                <ScrollView
                  // Another step's words start at the top.
                  key={i}
                  // What comes in under what you're reading doesn't move it.
                  maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
                  className="flex-1 px-5"
                  contentContainerStyle={{ paddingTop: FADE, paddingBottom: FADE }}>
                  {/* Which step, and in a repeated one which time. */}
                  <View className="mb-1 flex-row gap-1.5">
                    <Text variant="label" tone="muted">
                      {`Step ${i + 1} of ${steps.length}`}
                    </Text>
                    {i === step && count && round < rounds.length && !timer ? (
                      <>
                        <Text variant="label" tone="muted">
                          ·
                        </Text>
                        <Text variant="label" tone="muted">
                          {count}
                        </Text>
                      </>
                    ) : null}
                  </View>
                  <Text variant="heading">{chapter.text}</Text>
                  {chapter.ingredients.length ? (
                    <Section>
                      {/* A line's own room is above its words too: 7 from here to them. */}
                      <Text
                        variant="label"
                        tone="muted"
                        accessibilityRole="header"
                        className="-mb-1">
                        Ingredients
                      </Text>
                      {chapter.ingredients.map((ing, j) => (
                        <View key={`${ing.name}-${j}`}>
                          {j > 0 ? <Divider strength="subtle" /> : null}
                          <IngredientLine name={ing.name} amount={amount(ing, factor)} />
                        </View>
                      ))}
                    </Section>
                  ) : null}
                  <Section afterRow={chapter.ingredients.length > 0}>
                    <Talk
                      comments={comments.filter((c) => c.step === i + 1)}
                      creatorId={recipe.creator.id}
                      mine={yours}
                      mayWrite={mayWrite}
                      onOpen={(write) => {
                        const from = steps[i].start;
                        // It stops at its first frame by itself: that isn't you pointing at something.
                        const stopped = front.paused && front.time > from + 0.5;
                        onComments(i, stopped ? front.time : undefined, write);
                      }}
                      onSubscribe={guard(() =>
                        router.push(`/subscribe/${recipe.creator.id}?recipe=${recipe.id}`),
                      )}
                    />
                  </Section>
                  {/* Under the step you're on, whose words don't move when a timer starts or ends. */}
                  {i === step && waiting ? (
                    <>
                      {waitFor?.next !== undefined && waitFor.next !== at ? (
                        <Next
                          at={waitFor.until}
                          name={steps[waitFor.next - first].name}
                          text={chapters[waitFor.next].text}
                          picture={
                            <Thumb
                              poster={stills?.[waitFor.next]}
                              cacheKey={`still-${recipe.id}-${chapters[waitFor.next].start}`}
                            />
                          }
                          onPress={() => go(waitFor.next! - first)}
                        />
                      ) : null}
                      <Meanwhile
                        afterRow={waitFor?.next !== undefined && waitFor.next !== at}
                        steps={meanwhile(chapters, cooking, at, first).map((n) => ({
                          name: steps[n - first].name,
                          text: chapters[n].text,
                          go: () => go(n - first),
                        }))}
                      />
                    </>
                  ) : null}
                </ScrollView>
              );
            }}
          />
          {/* The words fade out at the top and bottom edges instead of being cut off. */}
          <EdgeFades />
        </View>

        <View className="flex-row gap-2 px-5">
          {/* The Overview grows out of it. */}
          <View
            onLayout={(e) => buttonWidth.set(e.nativeEvent.layout.width)}
            style={{ opacity: buttonless ? 0 : 1 }}>
            <Button size="lg" label="Overview" variant="secondary" onPress={onOverview} />
          </View>
          {looking && !done ? (
            // Only looking: the one thing to do is go back to where you are.
            <Button
              size="lg"
              label={
                timers.some((t) => t.step === steps[mine].index)
                  ? 'Back to timer'
                  : `Back to ${steps[mine].name.toLowerCase()}`
              }
              className="flex-1"
              onPress={() => go(mine)}
            />
          ) : round >= rounds.length ? (
            <Button
              size="lg"
              label={nextLabel}
              haptic={target === null ? 'success' : 'commit'}
              className="flex-1"
              onPress={goNext}
            />
          ) : waiting ? (
            <Button
              size="lg"
              label="Finish early"
              variant="secondary"
              className="flex-1"
              onPress={() =>
                // A long rest is worth a question, once.
                waitFor?.needs
                  ? ask('Finish this rest early?', `${waitFor.needs}.`, [
                      { label: 'Finish early', onPress: endRound },
                    ])
                  : endRound()
              }
            />
          ) : rang || !wait ? (
            <Button size="lg" label={moreLabel} className="flex-1" onPress={endRound} />
          ) : (
            <Button
              size="lg"
              label={waitFor?.start ?? `Start ${duration(wait)}`}
              icon={Timer}
              className="flex-1"
              onPress={start}
            />
          )}
        </View>
      </View>

      <StepVideo
        by={large}
        {...{ swap, gone }}
        place={{ left: (width - card) / 2, top, card }}
        shape={shape}>
        <Video player={clipA.player} wait={!clipA.there} {...stillOf(slots.a)} />
        <Animated.View pointerEvents="none" className="absolute inset-0" style={{ opacity: fade }}>
          <Video player={clipB.player} wait={!clipB.there} {...stillOf(slots.b)} />
        </Animated.View>
      </StepVideo>

      {/* What's on the video, over its card: this moves with neither. */}
      <View
        {...under}
        pointerEvents="box-none"
        className="absolute self-center"
        style={{ top, width: card, height: card }}>
        {/* Tap to pause or play; the small one on a timer opens it up. */}
        {done ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={small ? 'Show the video' : front.playing ? 'Pause' : 'Play'}
            onPress={() => {
              haptic('tap');
              hearTimers();
              if (small) {
                setEnlarged(true);
                front.play();
              } else front.toggle();
            }}
            className="absolute"
            style={
              small
                ? { left: THUMB.in, bottom: THUMB.in, width: THUMB.w, height: THUMB.h }
                : { top: 0, right: 0, bottom: 0, left: 0 }
            }
          />
        )}
        {waiting ? (
          <Reanimated.View
            pointerEvents="none"
            className="absolute items-center justify-center"
            style={[
              { left: THUMB.in, top: card - THUMB.in - THUMB.h, width: THUMB.w, height: THUMB.h },
              corner,
            ]}>
            {/* The small video is the button. */}
            <View aria-hidden>
              <IconButton icon={Maximize2} label="Show the video" variant="glass" />
            </View>
          </Reanimated.View>
        ) : null}
        {small ? null : (
          <Reanimated.View pointerEvents="box-none" className="absolute inset-0" style={controls}>
            <View pointerEvents="none" className="absolute inset-0 overflow-hidden rounded-lg">
              <BarFade />
            </View>
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <PlayBadge visible={front.paused && !front.scrubbing && !large.full} />
            </View>
            {/* Every step, the current one filling as it plays; drag it to look around in this step.
                Under the buttons, which keep all of theirs. */}
            <View className="absolute inset-x-3 bottom-0 h-11 justify-end pb-2">
              <ChapterBar
                spans={steps.map((s) => s.end - s.start)}
                current={step}
                clock={front.clock}
                origin={steps[0].start}
                progress={
                  (front.time - steps[step].start) /
                  Math.max(0.1, steps[step].end - steps[step].start)
                }
                scrub={{
                  within: true,
                  onStart: front.scrub.start,
                  onMove: (t) => front.scrub.to(steps[0].start + t),
                  onEnd: (t) => front.scrub.end(steps[0].start + t),
                  label: (t) => timecode(steps[0].start + t - steps[step].start),
                }}
              />
            </View>
            {/* Where you are in this step, on one line with the buttons. */}
            <View pointerEvents="none" className="absolute top-3 left-3">
              <Badge
                tone="dark"
                label={`${timecode(front.time - steps[step].start)} / ${timecode(steps[step].end - steps[step].start)}`}
              />
            </View>
            {/* The sound and the full screen, top right: the bottom has the step bar, and the video's own words. */}
            <View className="absolute top-3 right-3 flex-row gap-2">
              {sound}
              <IconButton
                icon={Maximize2}
                label="Full screen"
                variant="glass"
                onPress={large.open}
              />
            </View>
            {/* Timers of other steps, over the step bar. They make room for the time over your finger. */}
            <Reanimated.View
              pointerEvents={front.scrubbing ? 'none' : 'box-none'}
              className="absolute inset-x-3 bottom-8"
              style={overBar}>
              <Pills
                timers={pills}
                own={own}
                now={now}
                verbOf={(t) => waitVerb(chapters[t.step])}
                onPress={onTimers}
                onDone={(t) => {
                  haptic('tap');
                  look(t.step - first);
                }}
                onOwn={() => {
                  haptic('tap');
                  front.pause();
                  setEnlarged(false);
                }}
              />
            </Reanimated.View>
          </Reanimated.View>
        )}
      </View>

      {large.full ? (
        <OnFullScreen
          by={large}
          playing={front.playing}
          paused={front.paused}
          onToggle={front.toggle}
          sound={sound}
        />
      ) : null}
    </View>
  );
}

/** Background-coloured fades over the top and bottom edges of the words (on-video colours). */
function EdgeFades() {
  const bg = useCSSVariable('--color-background') as string;
  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[bg, `${bg}00`]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: FADE }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[`${bg}00`, bg]}
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: FADE }}
      />
    </>
  );
}

/**
 * Two timers as pills, then how many more. They open the Timers sheet, but for this step's `own`,
 * which swaps the big video back for the timer, and one that's done, which takes you to it.
 */
function Pills({
  timers,
  own,
  now,
  verbOf,
  onPress,
  onDone,
  onOwn,
}: {
  timers: CookTimer[];
  own?: CookTimer;
  now: number;
  verbOf: (timer: CookTimer) => string;
  onPress: () => void;
  onDone: (timer: CookTimer) => void;
  onOwn: () => void;
}) {
  const more = timers.length - 2;
  if (!timers.length) return null;
  return (
    <View className="flex-row justify-center gap-1.5">
      {timers.slice(0, 2).map((t) => (
        <TimerPill
          key={t.id}
          timer={t}
          now={now}
          verb={verbOf(t)}
          hint={
            t === own
              ? 'Shows the timer'
              : isDone(t, now)
                ? 'Goes to its step'
                : 'Opens your timers'
          }
          onPress={t === own ? onOwn : isDone(t, now) ? () => onDone(t) : onPress}
        />
      ))}
      {more > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${more} more ${more === 1 ? 'timer' : 'timers'}`}
          hitSlop={4}
          onPress={onPress}
          className="h-9 justify-center rounded-full bg-secondary px-3">
          <Text variant="label">{`+${more}`}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A square card where the video was, while the step waits: a ring that empties around the time. */
function WaitPanel({
  recipeId,
  timer,
  now,
  size,
  title,
  then,
}: {
  recipeId: string;
  timer: CookTimer;
  now: number;
  /** The card's side. */
  size: number;
  /** "Rest", "Bake". */
  title: string;
  /** "Stretch and fold at 8:15 PM". */
  then?: string;
}) {
  const ms = left(timer, now);
  const { fill, ink } = useTimerColors(ms, '--color-surface');
  const paused = timer.paused !== undefined;
  const long = ms >= 3_600_000 && !paused;
  const Glyph = paused ? Play : Pause;
  const [pressed, setPressed] = useState(false);
  const ring = size * RING;
  return (
    <View className="flex-1 items-center justify-center" style={{ backgroundColor: fill }}>
      <View className="items-center justify-center" style={{ width: ring, height: ring }}>
        <View className="absolute inset-0">
          <Progress size={ring} stroke={8} part={partLeft(timer, now)} ink={ink} />
        </View>
        <Text variant="label" numberOfLines={1} style={{ color: ink }}>
          {long ? `${title} until` : title}
        </Text>
        {/* A day is a word, too wide at the size of a time: "Wednesday". */}
        <Text
          variant={long && !/\d/.test(timeLeft(timer, now)) ? 'title' : 'display'}
          numberOfLines={1}
          style={[TIME, { color: ink }]}>
          {timeLeft(timer, now)}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: ink }}>
          {paused
            ? 'Paused'
            : long
              ? `${duration(ms / 1000)} left`
              : (then ?? `Ready at ${clock(timer.endsAt)}`)}
        </Text>
      </View>
      {/* Only the icon, in the card's own ink: its bars end 16 in, level with the small video. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Resume' : 'Pause'}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onPress={() => {
          haptic('tap');
          (paused ? resumeTimer : pauseTimer)(recipeId, timer.id);
        }}
        className="absolute right-0.75 bottom-1.25 h-11 w-11 items-center justify-center"
        style={{ opacity: pressed ? 0.6 : 1 }}>
        <Glyph size={28} strokeWidth={1.5} color={ink} fill={ink} />
      </Pressable>
    </View>
  );
}

/** A part of a step under its words, with a line over it. A row above it (`afterRow`) has room of its own. */
const Section = ({ afterRow = false, children }: { afterRow?: boolean; children: ReactNode }) => (
  <View className={afterRow ? 'mt-3' : 'mt-5'}>
    <Divider />
    <View className="pt-4">{children}</View>
  </View>
);

/** Steps to get on with while this one waits: offered, never jumped to. */
function Meanwhile({
  steps,
  afterRow,
}: {
  steps: { name: string; text: string; go: () => void }[];
  /** "Next" is above it. */
  afterRow: boolean;
}) {
  if (!steps.length) return null;
  return (
    <Section afterRow={afterRow}>
      <Text variant="label" tone="muted" className="pb-1">
        While you wait
      </Text>
      {steps.map((s, i) => (
        <View key={s.name}>
          {i > 0 ? <Divider strength="subtle" /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${s.name}. ${s.text}`}
            onPress={s.go}
            className="min-h-14 flex-row items-center gap-3 py-2">
            <View className="flex-1 gap-0.5">
              <Text variant="label">{s.name}</Text>
              <Text tone="muted" numberOfLines={1}>
                {s.text}
              </Text>
            </View>
            <Icon icon={ChevronRight} size={20} tone="muted" />
          </Pressable>
        </View>
      ))}
    </Section>
  );
}

/** What this wait is for: the step after it, and when. */
function Next({
  at,
  name,
  text,
  picture,
  onPress,
}: {
  /** On the clock, with a schedule. */
  at?: number;
  name: string;
  text: string;
  picture: ReactNode;
  onPress: () => void;
}) {
  const now = useNow(false);
  return (
    <Section>
      <Text variant="label" tone="muted" className="pb-1.5 tabular-nums">
        {at === undefined ? 'Next' : `Next, ${nextWhen(at, now)}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${text}`}
        onPress={onPress}
        className="min-h-14 flex-row items-center gap-3 py-2">
        <StepRow
          picture={
            <View className="h-13.75 w-11 overflow-hidden rounded-sm bg-secondary">{picture}</View>
          }
          name={name}>
          <Text numberOfLines={2}>{text}</Text>
        </StepRow>
      </Pressable>
    </Section>
  );
}
