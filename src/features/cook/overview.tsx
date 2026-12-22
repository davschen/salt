import { VideoView } from 'expo-video';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Minus,
  Plus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStills, type Recipe } from '@/data';
import type { Chapter as Part } from '@/lib/chapters';
import type { Cooking } from '@/lib/cooks';
import { dayAndTime, needsSchedule } from '@/lib/cook-plan';
import { amount } from '@/lib/ingredients';
import type { Schedule } from '@/lib/schedule';
import { duration, totalTime } from '@/lib/timing';
import { useClip } from '@/lib/use-clip';
import {
  Button,
  ConfirmButton,
  Divider,
  haptic,
  Icon,
  IconButton,
  NativeIconButton,
  SampleMedia,
  Text,
  Thumb,
} from '@/ui';

import { TimerPill } from './timer-pill';

/**
 * The whole recipe on one screen, and where you are in it: what cook mode opens on. Before you
 * start, the intro plays at the top (silent until tapped); once cooking it's down to the title,
 * so the steps come first. Tapping a step goes to it.
 */
export function Overview({
  recipe,
  steps,
  cooking,
  current,
  plan: whole,
  now,
  serves,
  onServes,
  onSchedule,
  onStep,
  onClose,
  onStartOver,
  onStop,
}: {
  recipe: Recipe;
  steps: Part[];
  cooking: Cooking | undefined;
  /** The step you're on (an index into `steps`), or -1 before you've started. */
  current: number;
  /** When to do what, for a recipe long enough to need it. */
  plan: Schedule | null;
  now: number;
  serves: number;
  onServes: (serves: number) => void;
  /** Opens the schedule, to pick when it's ready. */
  onSchedule: () => void;
  onStep: (step: number) => void;
  onClose: () => void;
  onStartOver: () => void;
  onStop: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [listing, setListing] = useState(false);
  const { data: stills } = useStills(recipe.id);
  const started = current >= 0;
  // The intro's too: often that's where the whole list is.
  const ingredients = recipe.chapters.flatMap((c) => c.ingredients);
  const factor = serves / recipe.serves;
  const total = totalTime(recipe.chapters);
  const timers = cooking?.timers ?? [];
  // Before you start, a recipe that runs into the night needs a time to be ready first.
  const schedule = needsSchedule(cooking, whole, now);
  const plan = schedule ? null : whole;
  const wanted = cooking?.readyAt;
  const late = plan && wanted && plan.ready - wanted >= 60_000;
  const onTimer = started && timers.some((t) => t.step === steps[current].index);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        {started ? (
          <View style={{ height: insets.top + 64 }} />
        ) : (
          <Hero recipe={recipe} introEnd={steps[0].start} />
        )}
        <View className="gap-1 px-5 pt-4 pb-3">
          <Text variant="title">{recipe.title}</Text>
          <Text tone="muted">
            {steps.length === 1 ? '1 step' : `${steps.length} steps`}
            {total ? ` · ${duration(total)}` : ''}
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

        {plan ? (
          <>
            <Divider />
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Opens the schedule"
              onPress={onSchedule}
              className="min-h-14 flex-row items-center gap-3 px-5 py-3">
              <View className="flex-1">
                <Text>{`Ready at ${dayAndTime(plan.ready, now)}`}</Text>
                {late || !wanted ? (
                  <Text variant="caption" tone="muted">
                    {late ? `Instead of ${dayAndTime(wanted, now)}` : 'If you start now'}
                  </Text>
                ) : null}
              </View>
              <Icon icon={ChevronRight} size={20} tone="muted" />
            </Pressable>
          </>
        ) : null}

        {ingredients.length ? (
          <>
            <Divider />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: listing }}
              accessibilityLabel={
                ingredients.length === 1 ? '1 ingredient' : `${ingredients.length} ingredients`
              }
              onPress={() => {
                haptic('select');
                setListing(!listing);
              }}
              className="min-h-14 flex-row items-center px-5">
              <Text className="flex-1">
                {ingredients.length === 1 ? '1 ingredient' : `${ingredients.length} ingredients`}
              </Text>
              <Icon icon={listing ? ChevronUp : ChevronDown} size={20} tone="muted" />
            </Pressable>
            {listing
              ? ingredients.map((ing, i) => (
                  <View key={i} className="px-5">
                    <Divider strength="subtle" />
                    <View className="flex-row gap-3 py-3">
                      <Text tone="muted" className="w-22">
                        {amount(ing, factor)}
                      </Text>
                      <Text className="flex-1">{ing.name}</Text>
                    </View>
                  </View>
                ))
              : null}
          </>
        ) : null}

        <Divider />
        {steps.map((step, i) => {
          const done = cooking?.finished.includes(step.index) ?? false;
          const text = recipe.chapters[step.index]?.text;
          const timer = timers.find((t) => t.step === step.index);
          // When it's next needed; a running timer says it better.
          const next = timer ? undefined : plan?.moments.find((m) => m.step === step.index);
          const at = next && recipe.chapters[step.index].timing ? dayAndTime(next.at, now) : '';
          return (
            <Pressable
              key={step.key}
              accessibilityRole="button"
              accessibilityLabel={`${step.name}${done ? ', done' : ''}${at ? `, ${at}` : ''}. ${text}`}
              accessibilityState={{ selected: i === current }}
              onPress={() => onStep(i)}
              className={`flex-row items-center gap-3 px-5 py-2.5 ${i === current ? 'bg-secondary' : ''}`}>
              <View className="h-20 w-16 overflow-hidden rounded-sm bg-secondary">
                <Thumb
                  poster={stills?.[step.index]}
                  // The same address but for its token: each step's own place in the video.
                  cacheKey={`still-${recipe.id}-${step.start}`}
                  hue={recipe.media.hue + i * 24 - 40}
                />
              </View>
              <View className="flex-1 gap-0.5">
                <Text variant="label" tone={i === current ? 'text' : 'muted'}>
                  {at ? `${step.name} · ${at}` : step.name}
                </Text>
                <Text numberOfLines={2} tone={done && i !== current ? 'muted' : 'text'}>
                  {text}
                </Text>
              </View>
              {timer ? <TimerPill timer={timer} now={now} /> : null}
              {done ? <Icon icon={Check} size={20} /> : null}
            </Pressable>
          );
        })}

        {started ? (
          <View className="gap-2.5 px-5 pt-6">
            <ConfirmButton
              label="Start over"
              confirmLabel="Tap again to start over"
              size="lg"
              variant="secondary"
              onConfirm={onStartOver}
            />
            <ConfirmButton
              label="Stop cooking"
              confirmLabel="Tap again to stop cooking"
              size="lg"
              variant="danger"
              onConfirm={onStop}
            />
          </View>
        ) : null}
      </ScrollView>

      <View className="absolute left-5" style={{ top: insets.top + 8 }}>
        <NativeIconButton symbol="xmark" icon={X} label="Close" dark onPress={onClose} />
      </View>
      <View
        className="border-t border-background-subtle px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}>
        <Button
          size="lg"
          label={
            schedule
              ? 'Set schedule'
              : onTimer
                ? 'Back to timer'
                : started
                  ? `Back to ${stepName(steps[current])}`
                  : `Go to ${stepName(steps[0])}`
          }
          onPress={() => (schedule ? onSchedule() : onStep(started ? current : 0))}
        />
      </View>
    </View>
  );
}

/** "step 3" in a sentence; a recipe that's all intro has one step without a number. */
const stepName = (step: Part) => (step.name === 'Intro' ? 'the step' : step.name.toLowerCase());

/** The intro on a loop, silent until you tap it; a still when the video has no intro. */
function Hero({ recipe, introEnd }: { recipe: Recipe; introEnd: number }) {
  const intro = recipe.intro && introEnd > 0;
  const [muted, setMuted] = useState(true);
  const clip = useClip(intro ? recipe.media : null, {
    autoplay: true,
    range: [0, introEnd || 1],
    muted,
  });
  if (!intro)
    return (
      <View className="aspect-square w-full overflow-hidden bg-secondary">
        <Thumb poster={recipe.media.poster} hue={recipe.media.hue} />
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={muted ? 'Play the intro with sound' : 'Mute the intro'}
      onPress={() => {
        haptic('select');
        setMuted(!muted);
      }}>
      <View className="aspect-square w-full overflow-hidden bg-secondary">
        {clip.player ? (
          <VideoView
            // No Live Text button over a paused frame (iOS).
            allowsVideoFrameAnalysis={false}
            player={clip.player}
            style={{ flex: 1 }}
            contentFit="cover"
            nativeControls={false}
          />
        ) : (
          <SampleMedia hue={recipe.media.hue} />
        )}
        <View className="absolute right-3 bottom-3 h-7.5 w-7.5 items-center justify-center rounded-full bg-scrim/40">
          <Icon icon={muted ? VolumeX : Volume2} size={16} />
        </View>
      </View>
    </Pressable>
  );
}
