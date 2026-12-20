import { useLocalSearchParams, usePreventZoomTransitionDismissal, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';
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
  // Opened from a Home card, iOS's zoom lets you swipe down to shrink the video back into it.
  // That's right on the first video, but further down it would steal the swipe down to the
  // previous video, so from the second on it is switched off (bounds nothing can start in).
  usePreventZoomTransitionDismissal(
    index > 0 ? { unstable_dismissalBoundsRect: { maxX: 0, maxY: 0 } } : undefined,
  );
  const { width } = useWindowDimensions();
  // How far the video has been dragged sideways: it follows the finger, then finishes or springs back.
  const [dragX] = useState(() => new Animated.Value(0));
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

  // Sideways swipes. iOS's full-screen back swipe fought the up/down feed (it started, then
  // snapped back), so the stack keeps only its edge swipe and this handles the rest of the
  // screen: the video follows the finger; let go to the right to go back, to the left to open
  // the creator, or short of either to spring back. The left edge is left to iOS.
  const springHome = () =>
    Animated.spring(dragX, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
  const sideways = Gesture.Pan()
    .runOnJS(true)
    .hitSlop({ left: -28 })
    .activeOffsetX([-20, 20])
    .failOffsetY([-15, 15])
    .onUpdate(({ translationX }) => dragX.setValue(translationX))
    .onEnd(({ translationX, velocityX }) => {
      const go = sidewaysSwipe(translationX, velocityX);
      if (go === 'back' && router.canGoBack()) {
        // The pop carries on from where the finger left it.
        router.back();
        return;
      }
      if (go === 'creator') {
        router.push(`/creator/${creatorId ?? recipe.creator.id}`);
        // Back in place by the time you come back.
        setTimeout(() => dragX.setValue(0), 500);
        return;
      }
      springHome();
    })
    .onFinalize((_, success) => {
      if (!success) springHome();
    });
  const dragged = {
    flex: 1,
    transform: [
      { translateX: dragX },
      {
        scale: dragX.interpolate({
          inputRange: [-width, 0, width],
          outputRange: [0.85, 1, 0.85],
          extrapolate: 'clamp',
        }),
      },
    ],
  };

  if (list.length === 1) {
    return (
      <GestureDetector gesture={sideways}>
        <View className="flex-1 bg-scrim">
          <Animated.View style={dragged}>
            <Player recipe={recipe} />
          </Animated.View>
        </View>
      </GestureDetector>
    );
  }

  return (
    <GestureDetector gesture={sideways}>
      <View className="flex-1 bg-scrim">
        <Animated.View style={dragged}>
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
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
