import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { VideoView } from 'expo-video';
import { Camera, FileText, Volume2, VolumeX, X } from 'lucide-react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Alert, Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMarkCooked, useMe, type Recipe } from '@/data';
import { chapters, timecode } from '@/lib/chapters';
import { amount } from '@/lib/ingredients';
import { forgetCook, updateCook, useCooks, withItem } from '@/lib/cooks';
import { useClip } from '@/lib/use-clip';
import { useCSSVariable } from 'uniwind';

import {
  Button,
  ChapterBar,
  Divider,
  haptic,
  NativeIconButton,
  OnVideo,
  PlayBadge,
  SampleMedia,
  Swap,
  Text,
  useReducedMotion,
} from '@/ui';

import { RecipeSheet } from './recipe-sheet';

/** The video's two players take turns, so a step change can crossfade between them. */
type Slot = 'a' | 'b';

/**
 * Cook mode: one step at a time, each looping its own part of the video, then a finish view
 * that records the cook and offers to add a photo of what you made.
 */
export function Cook({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const markCooked = useMarkCooked();
  const me = useMe();
  const [done, setDone] = useState(false);
  const [reading, setReading] = useState(false);
  // Hands are messy: the screen stays on while cooking.
  useKeepAwake();

  const list = chapters(
    recipe.chapters.map((c) => c.start),
    recipe.media.duration,
    recipe.intro,
  );
  // Steps only; a recipe that is all intro cooks as one step.
  const steps = recipe.intro && list.length > 1 ? list.slice(1) : list;
  const lastStep = steps.length - 1;
  // Closed part-way last time: it opens on that step, waiting, and asks (below). A recipe that
  // has lost steps since opens at the start.
  const [saved] = useState(() => useCooks.getState().cooks[recipe.id]);
  const resumeAt = Math.max(
    0,
    steps.findIndex((s) => s.index === saved?.step),
  );
  // How many you're cooking for, set in the full recipe: scales every amount, steps included.
  const [serves, setServes] = useState(saved?.serves ?? recipe.serves);
  const [step, setStep] = useState(resumeAt);
  const keep = (change: Parameters<typeof updateCook>[2]) =>
    updateCook(recipe.id, recipe.serves, change);
  const rangeOf = (i: number): [number, number] => [steps[i].start, steps[i].end];

  // Two players over the same video. The front one loops the current step; the back one waits,
  // paused, at the next step, so Next crossfades at once (Back waits a beat for its seek).
  const [slots, setSlots] = useState({
    a: resumeAt,
    b: Math.min(resumeAt + 1, lastStep),
    front: 'a' as Slot,
  });
  const [muted, setMuted] = useState(false);
  // You muted it yourself: new steps stay silent too.
  const [silenced, setSilenced] = useState(false);
  // You turned the sound back on: it stays on.
  const [keepSound, setKeepSound] = useState(false);
  // Only the front player is heard, so a step fading out doesn't talk over the next.
  const clipA = useClip(recipe.media, {
    autoplay: resumeAt === 0,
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
    keep(() => ({ step: steps[to].index }));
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
  // Being on a step is what makes it a cook.
  useEffect(() => {
    updateCook(recipe.id, recipe.serves, () => ({ step: steps[step].index }));
    // Once, as it opens; `go` keeps it up to date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!resumeAt) return;
    Alert.alert(
      `Pick up at step ${resumeAt + 1}?`,
      serves === recipe.serves
        ? 'You stopped there last time.'
        : `You stopped there last time, cooking for ${serves}.`,
      [
        {
          text: 'Start over',
          onPress: () => {
            forgetCook(recipe.id);
            setServes(recipe.serves);
            go(0);
          },
        },
        { text: 'Resume', isPreferred: true, onPress: () => front.play() },
      ],
    );
    // Asked once, as it opens; nothing else can be tapped until it's answered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (photo: boolean) => {
    // Only now is the cook over: Done can still go back to the steps.
    forgetCook(recipe.id);
    markCooked.mutate({ recipeId: recipe.id, name: me.name, photo });
    router.back();
  };

  const addPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
    finish(!result.canceled);
  };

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
    <>
      <OnVideo>
        <View
          className="flex-1 bg-background"
          style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }}>
          {done ? (
            <View className="flex-1 justify-center gap-5 px-5">
              <Text variant="display">Nice.</Text>
              <Text tone="muted">Add a photo of what you made? It shows first on the recipe.</Text>
              <Button size="lg" label="Add a photo" icon={Camera} onPress={addPhoto} />
              <Button size="lg" variant="secondary" label="Skip" onPress={() => finish(false)} />
              <Button
                size="lg"
                variant="secondary"
                label="Back to steps"
                onPress={() => setDone(false)}
              />
            </View>
          ) : (
            <>
              <View className="flex-row items-center px-5">
                <NativeIconButton
                  symbol="xmark"
                  icon={X}
                  label="Close"
                  dark
                  onPress={() => router.back()}
                />
                <Text variant="label" tone="muted" className="flex-1 text-center">
                  {`Step ${step + 1} of ${steps.length}`}
                </Text>
                {/* The whole recipe at a glance: every ingredient and step. */}
                <NativeIconButton
                  symbol="doc.text"
                  icon={FileText}
                  label="Full recipe"
                  dark
                  onPress={() => setReading(true)}
                />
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
                      (front.time - steps[step].start) /
                      Math.max(0.1, steps[step].end - steps[step].start)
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
                                    {amount(ing, serves / recipe.serves)}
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
                    keep((c) => ({ finished: withItem(c.finished, steps[step].index) }));
                    if (last) setDone(true);
                    else go(step + 1);
                  }}
                />
              </View>
            </>
          )}
        </View>
      </OnVideo>
      {/* Sheets follow the app theme, so this one sits outside OnVideo. */}
      <RecipeSheet
        recipe={recipe}
        parts={steps}
        current={step}
        open={reading}
        serves={serves}
        onServes={(n) => {
          setServes(n);
          keep(() => ({ serves: n }));
        }}
        onClose={() => setReading(false)}
        onPick={(i) => {
          setReading(false);
          go(i);
        }}
      />
    </>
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
