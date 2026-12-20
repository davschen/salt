import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { VideoView } from 'expo-video';
import { Camera, FileText, X } from 'lucide-react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { BlurView } from 'expo-blur';
import { useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMarkCooked, useMe, type Recipe } from '@/data';
import { chapters } from '@/lib/chapters';
import { amount } from '@/lib/ingredients';
import { useClip } from '@/lib/use-clip';
import { Button, ChapterBar, Divider, NativeIconButton, OnVideo, SampleMedia, Text } from '@/ui';

import { RecipeSheet } from './recipe-sheet';

/**
 * Cook mode: one step at a time, each looping its own part of the video, then a finish view
 * that records the cook and offers to add a photo of what you made.
 */
export function Cook({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const markCooked = useMarkCooked();
  const me = useMe();
  const [step, setStep] = useState(0);
  // The step whose words are on screen: it trails `step` while they swap (see `go`).
  const [shown, setShown] = useState(0);
  // -1 to 1 through a swap: 0 is settled; the words leave toward one side and arrive from the other.
  const [swap] = useState(() => new Animated.Value(0));
  const [blur] = useState(() => Animated.createAnimatedComponent(BlurView));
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
  // Each step loops its own part of the video.
  const clip = useClip(recipe.media, {
    autoplay: true,
    range: [steps[step].start, steps[step].end],
  });

  const chapter = recipe.chapters[steps[shown].index];

  // Next and Back: the video jumps at once; the words blur, fade and slide out, then the new
  // ones blur, fade and slide in (up for Next, down for Back). Reduce Motion just swaps them.
  const go = (to: number) => {
    setStep(to);
    const dir = to > step ? 1 : -1;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) {
        setShown(to);
        return;
      }
      Animated.timing(swap, { toValue: -dir, duration: 140, useNativeDriver: false }).start(() => {
        setShown(to);
        swap.setValue(dir);
        Animated.timing(swap, { toValue: 0, duration: 220, useNativeDriver: false }).start();
      });
    });
  };
  const away = swap.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 0, 1] });
  const Blur = blur;
  const last = step === steps.length - 1;

  const finish = (photo: boolean) => {
    markCooked.mutate({ recipeId: recipe.id, name: me.name, photo });
    router.back();
  };

  const addPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
    finish(!result.canceled);
  };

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

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Replay this step"
                onPress={() => clip.seek(steps[step].start)}
                className="mx-5 mt-4 aspect-[4/5] overflow-hidden rounded-lg bg-secondary">
                {clip.player ? (
                  <VideoView
                    player={clip.player}
                    style={{ flex: 1 }}
                    contentFit="cover"
                    nativeControls={false}
                  />
                ) : (
                  <SampleMedia hue={recipe.media.hue} />
                )}
                {/* Every step, the current one filling as it plays. */}
                <View className="absolute inset-x-3 bottom-2">
                  <ChapterBar
                    spans={steps.map((s) => s.end - s.start)}
                    current={step}
                    progress={
                      (clip.time - steps[step].start) /
                      Math.max(0.1, steps[step].end - steps[step].start)
                    }
                  />
                </View>
              </Pressable>

              <View className="flex-1">
                <Animated.View
                  className="flex-1"
                  style={{
                    opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                    transform: [
                      {
                        translateY: swap.interpolate({
                          inputRange: [-1, 1],
                          outputRange: [-16, 16],
                        }),
                      },
                    ],
                  }}>
                  <ScrollView className="flex-1 px-5 pt-5">
                    <Text variant="heading">{chapter.text}</Text>
                    {chapter.ingredients.length ? (
                      <View className="mt-4">
                        {chapter.ingredients.map((ing, i) => (
                          <View key={`${ing.name}-${i}`}>
                            {i > 0 ? <Divider strength="subtle" /> : null}
                            <View className="flex-row gap-3 py-2">
                              <Text tone="muted" className="w-22">
                                {amount(ing)}
                              </Text>
                              <Text className="flex-1">{ing.name}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </ScrollView>
                </Animated.View>
                {/* The blur in the swap: drawn over the words, clear when settled. */}
                <Blur
                  pointerEvents="none"
                  tint="dark"
                  intensity={away.interpolate({ inputRange: [0, 1], outputRange: [0, 24] })}
                  style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
                />
              </View>

              <View className="flex-row gap-2 px-5 pt-3">
                <Button
                  label="Back"
                  variant="secondary"
                  disabled={step === 0}
                  onPressDisabled={() => {}}
                  onPress={() => go(step - 1)}
                />
                <Button
                  label={last ? 'Done' : 'Next step'}
                  className="flex-1"
                  onPress={() => (last ? setDone(true) : go(step + 1))}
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
        onClose={() => setReading(false)}
        onPick={(i) => {
          setStep(i);
          setShown(i);
          setReading(false);
        }}
      />
    </>
  );
}
