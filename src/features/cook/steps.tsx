import { VideoView } from 'expo-video';
import { Volume2, VolumeX, X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Recipe } from '@/data';
import { timecode, type Chapter as Part } from '@/lib/chapters';
import { amount } from '@/lib/ingredients';
import { useClip } from '@/lib/use-clip';
import { useCSSVariable } from 'uniwind';

import {
  Button,
  ChapterBar,
  Divider,
  haptic,
  NativeIconButton,
  PlayBadge,
  SampleMedia,
  Swap,
  Text,
  useReducedMotion,
} from '@/ui';

/** The video's two players take turns, so a step change can crossfade between them. */
type Slot = 'a' | 'b';

/** The steps, one at a time, each looping its own part of the video. */
export function Steps({
  recipe,
  steps,
  initial,
  factor,
  onStep,
  onFinished,
  onOverview,
  onDone,
  onClose,
}: {
  recipe: Recipe;
  steps: Part[];
  /** The step to open on (an index into `steps`). */
  initial: number;
  /** Servings you're cooking for over the recipe's own: scales every amount. */
  factor: number;
  onStep: (step: number) => void;
  /** Next step or Done was tapped on this step. */
  onFinished: (step: number) => void;
  onOverview: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const lastStep = steps.length - 1;
  const [step, setStep] = useState(initial);
  const rangeOf = (i: number): [number, number] => [steps[i].start, steps[i].end];

  // Two players over the same video. The front one loops the current step; the back one waits,
  // paused, at the next step, so Next crossfades at once (Back waits a beat for its seek).
  const [slots, setSlots] = useState({
    a: initial,
    b: Math.min(initial + 1, lastStep),
    front: 'a' as Slot,
  });
  const [muted, setMuted] = useState(false);
  // You muted it yourself: new steps stay silent too.
  const [silenced, setSilenced] = useState(false);
  // You turned the sound back on: it stays on.
  const [keepSound, setKeepSound] = useState(false);
  // Only the front player is heard, so a step fading out doesn't talk over the next.
  const clipA = useClip(recipe.media, {
    autoplay: true,
    range: rangeOf(slots.a),
    muted: muted || slots.front !== 'a',
  });
  const clipB = useClip(recipe.media, {
    range: rangeOf(slots.b),
    muted: muted || slots.front !== 'b',
  });
  const front = slots.front === 'a' ? clipA : clipB;
  const back = slots.front === 'a' ? clipB : clipA;
  // 0 shows player a, 1 shows player b (it sits on top).
  const [fade] = useState(() => new Animated.Value(0));
  const still = useReducedMotion();

  // After two plays of a step the sound goes off by itself (the mute button shows it); the next
  // step brings it back. `heard`: plays this player had already counted when the step began.
  const [heard, setHeard] = useState(0);
  if (!keepSound && !muted && front.loops - heard >= 2) setMuted(true);

  // Next and Back: the video crossfades to the new step while the words swap (see Swap).
  const go = (to: number) => {
    if (to === step) return;
    const was = front;
    const next: Slot = slots.front === 'a' ? 'b' : 'a';
    // The other player becomes the front at once (a quick second tap just turns back again).
    setStep(to);
    onStep(to);
    if (!silenced) setMuted(false);
    setHeard(slots[next] === to ? back.loops : 0);
    setSlots((s) => ({ ...s, [next]: to, front: next }));
    // Always from the very start of the step, wherever that player last stopped.
    back.seek(steps[to].start);
    back.play();
    const target = next === 'b' ? 1 : 0;
    // Once the new step shows, the old player pauses and waits at the step after it.
    const settle = ({ finished }: { finished: boolean }) => {
      if (!finished) return;
      was.pause();
      setSlots((s) =>
        s.front === next ? { ...s, [next === 'a' ? 'b' : 'a']: Math.min(to + 1, lastStep) } : s,
      );
    };
    if (still) {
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
  const last = step === lastStep;

  const video = (clip: typeof clipA) =>
    clip.player ? (
      <VideoView
        player={clip.player}
        style={{ flex: 1 }}
        contentFit="cover"
        nativeControls={false}
      />
    ) : (
      <SampleMedia hue={recipe.media.hue} />
    );

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }}>
      <View className="flex-row items-center px-5">
        <NativeIconButton symbol="xmark" icon={X} label="Close" dark onPress={onClose} />
        <Text variant="label" tone="muted" className="flex-1 text-center">
          {`Step ${step + 1} of ${steps.length}`}
        </Text>
        <Button label="Overview" size="sm" variant="secondary" onPress={onOverview} />
      </View>

      <View className="mx-5 mt-4 aspect-[4/5] overflow-hidden rounded-lg bg-secondary">
        {/* Tap to pause or play. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={front.playing ? 'Pause' : 'Play'}
          onPress={() => {
            haptic('tap');
            front.toggle();
          }}
          className="flex-1">
          {video(clipA)}
          <Animated.View
            pointerEvents="none"
            className="absolute inset-0"
            style={{ opacity: fade }}>
            {video(clipB)}
          </Animated.View>
        </Pressable>
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <PlayBadge visible={!front.playing} />
        </View>
        {/* Where you are in this step, bottom left. */}
        <View
          pointerEvents="none"
          className="absolute bottom-7 left-3 rounded-full bg-scrim/40 px-2 py-1">
          <Text variant="caption" className="font-label tabular-nums">
            {`${timecode(front.time - steps[step].start)} / ${timecode(steps[step].end - steps[step].start)}`}
          </Text>
        </View>
        {/* The sound, bottom right. */}
        <View className="absolute right-3 bottom-6">
          <NativeIconButton
            symbol={muted ? 'speaker.slash.fill' : 'speaker.wave.2.fill'}
            icon={muted ? VolumeX : Volume2}
            label={muted ? 'Unmute' : 'Mute'}
            dark
            haptic="select"
            onPress={() => {
              setKeepSound(muted);
              setSilenced(!muted);
              setMuted(!muted);
            }}
          />
        </View>
        {/* Every step, the current one filling as it plays. */}
        <View pointerEvents="none" className="absolute inset-x-3 bottom-2">
          <ChapterBar
            spans={steps.map((s) => s.end - s.start)}
            current={step}
            progress={
              (front.time - steps[step].start) / Math.max(0.1, steps[step].end - steps[step].start)
            }
          />
        </View>
      </View>

      {/* The step's words; they swap with a blur and a slide as you go. */}
      <View className="flex-1">
        <Swap
          className="flex-1"
          fill
          value={step}
          render={(i) => {
            const chapter = recipe.chapters[steps[i].index];
            return (
              <ScrollView
                className="flex-1 px-5"
                contentContainerStyle={{ paddingTop: FADE, paddingBottom: FADE }}>
                <Text variant="heading">{chapter.text}</Text>
                {chapter.ingredients.length ? (
                  <View className="mt-4">
                    {chapter.ingredients.map((ing, j) => (
                      <View key={`${ing.name}-${j}`}>
                        {j > 0 ? <Divider strength="subtle" /> : null}
                        <View className="flex-row gap-3 py-2">
                          <Text tone="muted" className="w-22">
                            {amount(ing, factor)}
                          </Text>
                          <Text className="flex-1">{ing.name}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </ScrollView>
            );
          }}
        />
        {/* The words fade out at the top and bottom edges instead of being cut off. */}
        <EdgeFades />
      </View>

      <View className="flex-row gap-2 px-5">
        <Button
          size="lg"
          label="Back"
          variant="secondary"
          haptic="select"
          disabled={step === 0}
          onPressDisabled={() => {}}
          onPress={() => go(step - 1)}
        />
        <Button
          size="lg"
          label={last ? 'Done' : 'Next step'}
          haptic={last ? 'success' : 'commit'}
          className="flex-1"
          onPress={() => {
            onFinished(step);
            if (last) onDone();
            else go(step + 1);
          }}
        />
      </View>
    </View>
  );
}

/** How tall the fades at the top and bottom of the step's words are. */
const FADE = 20;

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
