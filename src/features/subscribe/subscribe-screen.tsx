import { useLocalSearchParams, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { timecode } from '@/lib/chapters';
import { useChangeCard } from '@/lib/card-declined';
import { NotHere } from '@/lib/not-here';
import { paired } from '@/lib/sentences';
import { Closed, useCreator, useCreatorRecipes, useMe, type Recipe } from '@/data';
import {
  ask,
  Avatar,
  Button,
  NativeIconButton,
  OnVideo,
  Text,
  Thumb,
  toast,
  useReducedMotion,
} from '@/ui';

/**
 * /subscribe/[id] (modal): subscribe to a creator, by the month, or cancel. Payment happens on Stripe's
 * page in the browser; access arrives from the server once Stripe confirms. Until then the page waits and
 * offers no second Subscribe, also when it was closed and opened again. A
 * cancelled subscription runs to the end of what's paid, says when, and can go on after all.
 */
export function SubscribeScreen() {
  const { id, recipe } = useLocalSearchParams<{ id: string; recipe?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const asked = useCreator(id);
  const { data: creator } = asked;
  const { data: recipes = [] } = useCreatorRecipes(id);
  const me = useMe();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const subscribed = me.subscriptions.includes(id);
  const since = me.paying[id];
  const card = useChangeCard(id);
  const slow = useSlow(since);
  // Whoever subscribes here goes back to what they came from once they're in.
  const [waits, setWaits] = useState(false);
  if (since !== undefined && !waits && !subscribed) setWaits(true);
  const isIn = waits && subscribed;
  const leave = useEffectEvent(() => router.back());
  useEffect(() => {
    if (isIn) leave();
  }, [isIn]);
  if (!creator) return <NotHere what="page" asked={asked} close={() => router.back()} />;

  const ends = card.unpaid ? undefined : me.ending[id];
  const endDate = ends
    ? new Date(ends)
        .toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
        .replace(' ', '\u00a0')
    : '';
  // The creator's free trial, once per fan: not for anyone who has subscribed to them before.
  const trial = me.subscribedBefore.includes(id) ? 0 : (creator.trialDays ?? 0);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      return await action();
    } catch (e) {
      setError(e instanceof Closed ? e.message : 'That didn’t go through. Try again.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const subscribe = () => {
    setWaits(true);
    // Closed without paying: as it was.
    void run(() => me.subscribe(id, recipe)).then((within) => within || setWaits(false));
  };
  const keep = () =>
    void run(() => me.subscribe(id)).then((kept) => {
      if (!kept) return;
      toast('You keep your subscription');
      router.back();
    });
  const cancel = () => void run(() => me.unsubscribe(id).then(() => router.back()));

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
      <View className="items-start px-5">
        <NativeIconButton symbol="xmark" icon={X} label="Close" onPress={() => router.back()} />
      </View>
      {/* Centred, with a few of their recipes floating around it. */}
      <View className="flex-1 justify-center">
        {/* One or two would hang there by themselves. */}
        {(recipes.length < 3 ? [] : recipes.slice(0, SPOTS.length)).map((r, i) => (
          <Floating key={r.id} recipe={r} spot={SPOTS[i]} index={i} />
        ))}
        {/* On an iPhone 20 from the photo to the capitals and 20 from them to the line below (measured on the
            owner's): iOS sets the capitals high in their line. The web shows it uneven. */}
        <View className="items-center px-10">
          <Avatar name={creator.name} photo={creator.photo} size="xl" />
          <View className="self-stretch pt-5.75 pb-0.25">
            <Text variant="title" className="text-center">
              {creator.name}
            </Text>
          </View>
          <Text tone="muted" className="self-stretch text-center">
            {paired(
              card.unpaid
                ? 'Your free trial is over, and your card didn’t go through. The recipes open again once it does.'
                : ends
                  ? `Your subscription ends ${endDate}. Everything stays open until then.`
                  : subscribed
                    ? 'You’re subscribed. Every recipe, full videos and cook mode.'
                    : 'Every recipe, full videos and cook mode.',
            )}
          </Text>
        </View>
      </View>

      {ends ? (
        <View className="gap-2 px-5">
          <Button size="lg" label="Keep subscription" loading={busy} onPress={keep} />
          {/* As high as its two lines whatever it says, so nothing moves. */}
          <View accessibilityLiveRegion="polite" className="min-h-8.5">
            {(error
              ? [error]
              : ['Nothing to pay now.', `It renews on ${endDate}, at the price you had.`]
            ).map((line) => (
              <Text
                key={line}
                variant="caption"
                tone={error ? 'muted' : 'subtle'}
                className="text-center">
                {paired(line)}
              </Text>
            ))}
          </View>
        </View>
      ) : subscribed ? (
        <View className="gap-2 px-5">
          {card.unpaid ? (
            <Button
              size="lg"
              label="Change card"
              loading={card.busy}
              onPress={() => void card.change().then((paid) => paid && router.back())}
            />
          ) : null}
          <Button
            size="lg"
            variant="secondary"
            label="Cancel subscription"
            loading={busy}
            onPress={() =>
              ask(
                `Cancel your subscription to ${creator.name}?`,
                card.unpaid
                  ? 'You haven’t paid anything, so it ends right away.'
                  : 'You keep everything until the time you’ve paid for ends.',
                [
                  {
                    ...{ label: 'Cancel subscription', loses: true },
                    onPress: cancel,
                  },
                ],
                'Keep it',
              )
            }
          />
          {error ? (
            <Text variant="label" tone="muted" className="text-center">
              {error}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="gap-2 px-5">
          <Button
            size="lg"
            label={trial ? 'Start free trial' : `Subscribe for $${creator.price} a month`}
            loading={busy || since !== undefined}
            onPress={subscribe}
          />
          {/* As high as its two lines whatever it says, so nothing moves. */}
          <View accessibilityLiveRegion="polite" className="min-h-8.5">
            {(since !== undefined
              ? [
                  slow
                    ? 'You’ve paid. This can take a minute, and you’ll get in by yourself.'
                    : 'Getting your subscription ready',
                ]
              : error
                ? [error]
                : [
                    trial
                      ? `Free for ${trial} days, then $${creator.price} a month. Cancel anytime.`
                      : 'Renews every month. Cancel anytime.',
                    'You pay on Stripe’s secure page.',
                  ]
            ).map((line) => (
              <Text
                key={line}
                variant="caption"
                tone={error || since !== undefined ? 'muted' : 'subtle'}
                className="text-center">
                {paired(line)}
              </Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** Twenty seconds after paying. */
function useSlow(since: number | undefined) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (since === undefined) return;
    const id = setTimeout(() => setSlow(true), Math.max(0, since + 20_000 - Date.now()));
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [since]);
  return slow;
}

/**
 * Where the floating recipes sit around the middle (share of the area's width and height),
 * how big they are and how they're tilted: two above, two beside, one below.
 */
const SPOTS = [
  { left: '5%', top: '4%', size: 92, turn: -6 },
  { left: '68%', top: '1%', size: 80, turn: 5 },
  { left: '1%', top: '64%', size: 76, turn: 4 },
  { left: '72%', top: '60%', size: 96, turn: -4 },
  { left: '40%', top: '84%', size: 68, turn: 3 },
] as const;

/**
 * One of the creator's recipes drifting gently in place: a square frame with its length in the
 * corner. Each drifts on its own beat; Reduce Motion holds them still. Drawn only.
 */
function Floating({
  recipe,
  spot,
  index,
}: {
  recipe: Recipe;
  spot: (typeof SPOTS)[number];
  index: number;
}) {
  const [drift] = useState(() => new Animated.Value(0));
  const still = useReducedMotion();
  useEffect(() => {
    if (still) return;
    const half = 2600 + index * 350;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: half,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: half,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, index, still]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute overflow-hidden rounded-md bg-secondary"
      style={{
        left: spot.left,
        top: spot.top,
        width: spot.size,
        height: spot.size,
        transform: [
          { rotate: `${spot.turn}deg` },
          {
            translateY: drift.interpolate({
              inputRange: [0, 1],
              outputRange: index % 2 ? [-6, 6] : [6, -6],
            }),
          },
        ],
      }}>
      <Thumb poster={recipe.media.poster} />
      {/* On-video colours: light text on a dark pill, in either mode. */}
      <OnVideo>
        <View className="absolute right-1.5 bottom-1.5 rounded-full bg-scrim/50 px-1.5 py-0.5">
          <Text variant="caption" className="font-label">
            {timecode(recipe.media.duration)}
          </Text>
        </View>
      </OnVideo>
    </Animated.View>
  );
}
