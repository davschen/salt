import { useLocalSearchParams, usePreventZoomTransitionDismissal, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { useFeed, useMe, usePrefetchCreator, useRecipe, type Recipe } from '@/data';
import { loadMore } from '@/lib/more';
import { useNowPlaying } from '@/lib/now-playing';
import { BlockedNote } from '@/lib/safety-flow';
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
  const home = useFeed();
  const { data: feed } = home;
  const router = useRouter();
  const setCreator = useNowPlaying((s) => s.setCreator);
  const creatorId = useNowPlaying((s) => s.creatorId);
  const prefetchCreator = usePrefetchCreator();
  // Dragging the chapter bar: every other swipe waits.
  const scrubbing = useNowPlaying((s) => s.scrubbing);
  const blocked = useMe((m) => m.blocked);
  const [index, setIndex] = useState(0);
  // Opened from a Home card, iOS's zoom adds its own swipe-to-close, which took every swipe
  // down, even the one meant for the previous video. iOS reads its limits only as the screen
  // opens, so they can't follow the page: it may start only from the left edge (the edge swipe
  // back), and a swipe down on the first video is ours (`down` below), the rest the feed's.
  usePreventZoomTransitionDismissal({ unstable_dismissalBoundsRect: { maxX: 28 } });
  const { width, height } = useWindowDimensions();
  // How far the video has been dragged sideways: it follows the finger, then finishes or springs back.
  const [dragX] = useState(() => new Animated.Value(0));
  const [dragY] = useState(() => new Animated.Value(0));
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

  if (blocked.some((b) => b.id === recipe.creator.id))
    return (
      <OnVideo>
        <BlockedNote name={recipe.creator.name} />
      </OnVideo>
    );

  const all = feed ? [...feed.picks, ...feed.latest] : [];
  const at = all.findIndex((r) => r.id === recipe.id);
  // From the feed: carry on from this recipe. From elsewhere (the calendar, a creator): it, then the feed.
  const list: Recipe[] =
    at >= 0 ? [recipe, ...all.slice(at + 1)] : [recipe, ...all.filter((r) => r.id !== recipe.id)];

  // Sideways swipes. iOS's full-screen back swipe fought the up/down feed (it started, then
  // snapped back), so the stack keeps only its edge swipe and this handles the rest of the
  // screen: the video follows the finger; let go to the right to go back, to the left to open
  // the creator, or short of either to spring back. The left edge is left to iOS.
  const springHome = () => {
    Animated.spring(dragX, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    Animated.spring(dragY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
  };
  const sideways = Gesture.Pan()
    .runOnJS(true)
    .enabled(!scrubbing)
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
  // Swipe down on the first video (there's none before it): it follows the finger and shrinks,
  // then goes back (into its card, when opened from Home) or springs back if let go early.
  const down = Gesture.Pan()
    .runOnJS(true)
    .enabled(index === 0 && !scrubbing)
    .hitSlop({ left: -28 })
    .activeOffsetY(20)
    .failOffsetY(-10)
    .failOffsetX([-20, 20])
    .onUpdate(({ translationY }) => dragY.setValue(Math.max(0, translationY)))
    .onEnd(({ translationY, velocityY }) => {
      if ((translationY > 120 || velocityY > 800) && router.canGoBack()) router.back();
      else springHome();
    })
    .onFinalize((_, success) => {
      if (!success) springHome();
    });
  const swipes = Gesture.Race(sideways, down);
  const dragged = {
    flex: 1,
    transform: [
      { translateX: dragX },
      { translateY: dragY },
      {
        scale: dragY.interpolate({
          inputRange: [0, height],
          outputRange: [1, 0.7],
          extrapolate: 'clamp',
        }),
      },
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
      <GestureDetector gesture={swipes}>
        <View className="flex-1 bg-scrim">
          <Animated.View style={dragged}>
            <Player recipe={recipe} />
          </Animated.View>
        </View>
      </GestureDetector>
    );
  }

  return (
    <GestureDetector gesture={swipes}>
      <View className="flex-1 bg-scrim">
        <Animated.View style={dragged}>
          <OnVideo>
            <FeedPager
              still={scrubbing}
              onPage={(i) => {
                setIndex(i);
                if (i > list.length - 5) loadMore(home)();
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
