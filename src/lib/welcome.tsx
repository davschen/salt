import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useFeed, useRecipe, type Recipe } from '@/data';
import { Button, NativeIconButton, OnVideo, Text, useReducedMotion, Video } from '@/ui';

import { useLayers } from './recipe-layer';
import { paired } from './sentences';
import { useClip } from './use-clip';

/**
 * What somebody who isn't signed in sees: the food first (owner, 2026-12-25). A recipe's video on top, silent
 * and over and over, and one button. As Profile, and with a ✕ when something they tapped needs an account.
 */
export function Welcome({
  recipeId,
  onClose,
  onContinue,
  bottom,
  words = 'Save recipes, plan your week, and post your own.',
  action = 'Continue with email',
  waiting,
  onSkip,
}: {
  /** The recipe they were on; else the first free one on Home. */
  recipeId?: string;
  onClose?: () => void;
  onContinue: () => void;
  /** Room under the button. */
  bottom: number;
  /** Under the title. */
  words?: string;
  action?: string;
  /** The button waits on the server. */
  waiting?: boolean;
  /** "Not now", under the button. */
  onSkip?: () => void;
}) {
  return (
    <OnVideo>
      <Page {...{ recipeId, onClose, onContinue, bottom, words, action, waiting, onSkip }} />
    </OnVideo>
  );
}

function Page({ recipeId, onClose, onContinue, bottom, ...props }: Parameters<typeof Welcome>[0]) {
  const { words = '', action = '', waiting, onSkip } = props;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { data: feed } = useFeed();
  const { data: theirs } = useRecipe(recipeId ?? '');
  const free = feed?.find((r) => r.access === 'free');
  const recipe = recipeId ? theirs : free;
  const open = () =>
    // They came from it.
    recipeId && onClose ? onClose() : recipe && router.push(`/recipe/${recipe.id}`);
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ minHeight: height, paddingBottom: bottom }}>
        {/* What the words leave, and a little under them. */}
        <View className="flex-1" style={{ minHeight: height * 0.25 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recipe ? `Open ${recipe.title}` : 'Loading'}
            disabled={!recipe}
            onPress={open}
            className="absolute inset-x-0 top-0 -bottom-8 overflow-hidden">
            {recipe ? <Food key={recipe.id} recipe={recipe} /> : null}
            <Fade />
          </Pressable>
        </View>
        <View className="px-5">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recipe ? `${recipe.title}, by ${recipe.creator.name}` : 'Loading'}
            disabled={!recipe}
            onPress={open}
            hitSlop={{ top: 14, bottom: 10 }}
            className="self-start pb-3.5">
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {recipe ? `${recipe.title} · ${recipe.creator.name}` : ' '}
            </Text>
          </Pressable>
          <Text variant="display" numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">
            {'Cook\nwith Salt'}
          </Text>
          <Text tone="muted" className="pt-3.5 pb-6">
            {paired(words)}
          </Text>
          <Button size="lg" label={action} loading={waiting} onPress={onContinue} />
          {onSkip ? (
            <Button variant="tertiary" label="Not now" onPress={onSkip} className="mt-1" />
          ) : null}
        </View>
      </ScrollView>
      {onClose ? (
        <View className="absolute left-5" style={{ top: insets.top + 12 }}>
          <NativeIconButton symbol="xmark" icon={X} label="Close" dark onPress={onClose} />
        </View>
      ) : null}
    </View>
  );
}

/** Its video, loaded once this is in front and playing only then; its cover before that, and with Reduce Motion. */
function Food({ recipe }: { recipe: Recipe }) {
  const still = useReducedMotion();
  const covered = useLayers((s) => s.layers.some((l) => l.away === 'no' && l.state !== 'landed'));
  // Profile is drawn at launch, before anybody goes there.
  const front = useIsFocused() && !covered;
  const [seen, setSeen] = useState(front);
  if (front && !seen) setSeen(true);
  const clip = useClip(seen && !still && recipe.media.uri ? recipe.media : null, {
    ...{ autoplay: true, loop: true, muted: true },
  });
  const { play, pause } = clip;
  useEffect(() => {
    if (!seen) return;
    if (front) play();
    else pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when that changes
  }, [front, seen]);
  return <Video player={seen && !still ? clip.player : null} poster={recipe.media.poster} />;
}

/** Darker behind the clock, and into the page at its foot. */
function Fade() {
  const page = useCSSVariable('--color-background') as string | undefined;
  if (!page) return null;
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[`${page}73`, `${page}00`, `${page}00`, page]}
      locations={[0, 0.2, 0.6, 0.97]}
      style={StyleSheet.absoluteFill}
    />
  );
}
