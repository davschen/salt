import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { useFeed, usePrefetchCreator, useRecipe, type Recipe } from '@/data';
import { useNowPlaying } from '@/lib/now-playing';
import { OnVideo } from '@/ui';

import { FeedPager } from './feed-pager';
import { Player } from './player';

/** What a finished sideways swipe on the video does: far enough, or fast enough, either way. */
export function sidewaysSwipe(translationX: number, velocityX: number): 'back' | 'creator' | null {
  if (translationX > 60 || velocityX > 500) return 'back';
  if (translationX < -60 || velocityX < -500) return 'creator';
  return null;
}

/**
 * /recipe/[id]: the recipe full screen, then the rest of your feed below it, like TikTok. Swipe
 * up for the next video (the page follows your finger); only the one on screen plays, and only
 * it and its neighbours are mounted. Swipe left for the creator of the video on screen; swipe
 * right anywhere to go back where you came from (from the very edge, iOS's own back swipe).
 */
export function RecipeFeed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe } = useRecipe(id);
  const { data: feed } = useFeed();
  const router = useRouter();
  const setCreator = useNowPlaying((s) => s.setCreator);
  const creatorId = useNowPlaying((s) => s.creatorId);
  const prefetchCreator = usePrefetchCreator();
  const [index, setIndex] = useState(0);
  const firstCreator = recipe?.creator.id;
  useEffect(() => {
    if (!firstCreator) return;
    setCreator(firstCreator);
    prefetchCreator(firstCreator);
  }, [firstCreator, setCreator, prefetchCreator]);

  if (!recipe) {
    return (
      <OnVideo>
        <View className="flex-1 bg-background" />
      </OnVideo>
    );
  }

  const all = feed ? [...feed.picks, ...feed.latest] : [];
  const at = all.findIndex((r) => r.id === recipe.id);
  // From the feed: carry on from this recipe. From elsewhere (Saves, a creator): it, then the feed.
  const list: Recipe[] =
    at >= 0 ? [recipe, ...all.slice(at + 1)] : [recipe, ...all.filter((r) => r.id !== recipe.id)];

  // Sideways swipes, decided on release. iOS's full-screen back swipe fought the up/down feed
  // (it started, then snapped back), so the stack keeps only its edge swipe and this handles the
  // rest of the screen: right goes back, left opens the creator. The left edge is left to iOS.
  const sideways = Gesture.Pan()
    .runOnJS(true)
    .hitSlop({ left: -28 })
    .activeOffsetX([-20, 20])
    .failOffsetY([-15, 15])
    .onEnd(({ translationX, velocityX }) => {
      const go = sidewaysSwipe(translationX, velocityX);
      if (go === 'back' && router.canGoBack()) router.back();
      if (go === 'creator') router.push(`/creator/${creatorId ?? recipe.creator.id}`);
    });

  if (list.length === 1) {
    return (
      <GestureDetector gesture={sideways}>
        <View className="flex-1">
          <Player recipe={recipe} />
        </View>
      </GestureDetector>
    );
  }

  return (
    <GestureDetector gesture={sideways}>
      <OnVideo>
        <FeedPager
          onPage={(i) => {
            setIndex(i);
            const creator = list[i]?.creator.id;
            if (creator) {
              setCreator(creator);
              prefetchCreator(creator);
            }
          }}>
          {list.map((r, i) => (
            <View key={r.id} className="flex-1 bg-background">
              {Math.abs(i - index) <= 1 ? <Player recipe={r} active={i === index} /> : null}
            </View>
          ))}
        </FeedPager>
      </OnVideo>
    </GestureDetector>
  );
}
