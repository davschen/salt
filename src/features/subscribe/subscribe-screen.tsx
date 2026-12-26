import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { timecode } from '@/lib/chapters';
import { NotHere } from '@/lib/not-here';
import { trialLead, YEAR_IN_MONTHS } from '@/lib/pricing';
import { useCreator, useCreatorRecipes, useMe, type Recipe } from '@/data';
import {
  ask,
  Avatar,
  Button,
  Divider,
  Icon,
  NativeIconButton,
  OnVideo,
  Text,
  Thumb,
  useReducedMotion,
} from '@/ui';

/**
 * /subscribe/[id] (modal): subscribe to a creator, monthly or yearly, or cancel. Payment happens
 * on Stripe's page in the browser; access arrives from the server once Stripe confirms. A
 * cancelled subscription runs to the end of what's paid and says when.
 */
export function SubscribeScreen() {
  const { id, recipe } = useLocalSearchParams<{ id: string; recipe?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const asked = useCreator(id);
  const { data: creator } = asked;
  const { data: recipes = [] } = useCreatorRecipes(id);
  const me = useMe();
  const [plan, setPlan] = useState<'month' | 'year'>('month');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!creator) return <NotHere what="page" asked={asked} close={() => router.back()} />;

  const subscribed = me.subscriptions.includes(id);
  const ends = me.ending[id];
  const endDate = ends
    ? new Date(ends).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
    : '';
  const yearly = creator.price * YEAR_IN_MONTHS;
  // The creator's free trial, once per fan: not for anyone who has subscribed to them before.
  const trial = me.subscribedBefore.includes(id) ? 0 : (creator.trialDays ?? 0);
  const lead = trialLead(trial);
  const plans = [
    {
      key: 'month' as const,
      label: `$${creator.price} a month`,
      note: lead ? `${lead}billed monthly. Cancel anytime` : 'Cancel anytime',
    },
    {
      key: 'year' as const,
      label: `$${yearly} a year`,
      note: `${lead ? `${lead}billed yearly. ` : ''}Save ${Math.round((1 - YEAR_IN_MONTHS / 12) * 100)}%`,
    },
  ];
  // Closes once the server confirms; a failure stays here and says so.
  const done = (action: () => Promise<void>) => () => {
    setBusy(true);
    void action()
      .finally(() => setBusy(false))
      .then(
        () => router.back(),
        () => setError("That didn't go through. Try again."),
      );
  };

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
            {ends
              ? `Your subscription ends ${endDate}. Everything stays open until then.`
              : subscribed
                ? "You're subscribed. Every recipe, full videos and cook mode."
                : 'Every recipe, full videos and cook mode.'}
          </Text>
        </View>
      </View>

      {ends ? null : subscribed ? (
        <View className="gap-2 px-5">
          <Button
            size="lg"
            variant="secondary"
            label="Cancel subscription"
            loading={busy}
            onPress={() =>
              ask(
                `Cancel your subscription to ${creator.name}?`,
                'You keep everything until the time you’ve paid for ends.',
                [
                  {
                    ...{ label: 'Cancel subscription', loses: true },
                    onPress: done(() => me.unsubscribe(id)),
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
        <>
          <Divider />
          {plans.map((p, k) => (
            <View key={p.key}>
              {k > 0 ? <Divider strength="subtle" inset={20} /> : null}
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: plan === p.key }}
                onPress={() => setPlan(p.key)}
                className="flex-row items-center px-5 py-3.5">
                <View className="flex-1">
                  <Text>{p.label}</Text>
                  <Text variant="caption" tone="subtle">
                    {p.note}
                  </Text>
                </View>
                {plan === p.key ? <Icon icon={Check} size={20} /> : null}
              </Pressable>
            </View>
          ))}
          <Divider />
          <View className="gap-2 px-5 pt-4">
            <Button
              size="lg"
              label={trial ? 'Start free trial' : 'Subscribe'}
              loading={busy}
              onPress={done(() => me.subscribe(id, plan, recipe))}
            />
            {error ? (
              <Text variant="label" tone="muted" className="text-center">
                {error}
              </Text>
            ) : null}
            <Text variant="caption" tone="subtle" className="text-center">
              {"Payment opens on Stripe's secure page. Cancel anytime."}
            </Text>
          </View>
        </>
      )}
    </View>
  );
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
