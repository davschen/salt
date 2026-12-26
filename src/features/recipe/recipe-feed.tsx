import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useContext, useEffect, useRef, useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { useFeed, useMe, usePrefetchCreator, useRecipe, type Recipe } from '@/data';
import { NotHere } from '@/lib/not-here';
import { loadMore } from '@/lib/more';
import { useNowPlaying } from '@/lib/now-playing';
import { go } from '@/lib/recipe-layer';
import { BlockedNote } from '@/lib/safety-flow';
import { OnVideo } from '@/ui';

import { FeedPager } from './feed-pager';
import { HostContext } from './host';
import { Parked } from './parked';
import { Player } from './player';

/** Flipping fast (a page less than `ROW` after the last): no finger and no movement for `QUIET`, and only then is
 * there time for more than the video itself. One swipe at a time doesn't need that. */
const ROW = 1000;
const QUIET = 300;
/** If the pager never says that it stopped. */
const SETTLED = 800;
/** Pages ready after the one you're on: two, so that flipping fast doesn't have to wait for one. */
const AHEAD = 2;

/**
 * Whether a page is mounted, with the feed's middle at `rest`: that one, the one before it and two after it.
 * The page you're on always is.
 */
export const isMounted = (i: number, index: number, rest: number, only = false) =>
  i === index || (only ? i === rest : i >= rest - 1 && i <= rest + AHEAD);
/**
 * Where that middle has to be now you've come to a page: where it was, or here when the next one (or the one
 * before, going back) isn't there yet. That can't wait until you stand still.
 */
export const middleFor = (page: number, rest: number) =>
  isMounted(page + 1, page, rest) && isMounted(Math.max(0, page - 1), page, rest) ? rest : page;

/** What a finished sideways swipe on the video does: far enough, or fast enough, either way. */
export function sidewaysSwipe(translationX: number, velocityX: number): 'back' | 'creator' | null {
  if (translationX > 60 || velocityX > 500) return 'back';
  if (translationX < -60 || velocityX < -500) return 'creator';
  return null;
}

/**
 * The feed's videos in the order they had when the player opened, so the one you're on never moves:
 * what loads later joins at the end, and one that left the feed keeps its place.
 */
export function inPlace(pages: Recipe[], feed: Recipe[]): Recipe[] {
  const now = new Map(feed.map((r) => [r.id, r]));
  // A Map keeps the order things first came in, and each once.
  return [...new Map([...pages, ...feed].map((r) => [r.id, now.get(r.id) ?? r])).values()];
}

/**
 * /recipe/[id]: one recipe full screen, from a link. Swipe left for its creator; swipe right anywhere
 * to go back where you came from (from the very edge, iOS's own back swipe).
 *
 * Opened from a picture, the same `Pages` are in a layer at the root instead (`RecipeLayers`). From Home
 * they're a feed, like TikTok: swipe up for the next video and down for the one before (the page follows
 * your finger); only the one on screen plays, and only it, the one before and the two after it are mounted.
 */
export function RecipeFeed() {
  const { id, parked } = useLocalSearchParams<{ id: string; parked?: string }>();
  return parked ? <Parked n={Number(parked)} /> : <Feed id={id} />;
}

function Feed({ id }: { id: string }) {
  const asked = useRecipe(id);
  const { data: recipe } = asked;
  const blocked = useMe((m) => m.blocked);
  const focused = useIsFocused();
  if (!recipe)
    return (
      <OnVideo>
        <NotHere what="recipe" asked={asked} />
      </OnVideo>
    );
  if (blocked.some((b) => b.id === recipe.creator.id))
    return (
      <OnVideo>
        <BlockedNote name={recipe.creator.name} />
      </OnVideo>
    );
  return (
    <HostContext.Provider value={{ focused }}>
      <Pages recipe={recipe} />
    </HostContext.Provider>
  );
}

export function Pages({ recipe }: { recipe: Recipe }) {
  const home = useFeed();
  const router = useRouter();
  const { layer } = useContext(HostContext);
  const setCreator = useNowPlaying((s) => s.setCreator);
  const creatorId = useNowPlaying((s) => s.creatorId);
  const prefetchCreator = usePrefetchCreator();
  // Dragging the chapter bar: every other swipe waits.
  const scrubbing = useNowPlaying((s) => s.scrubbing);
  const blocked = useMe((m) => m.blocked);
  const { width, height } = useWindowDimensions();
  // How far the video has been dragged sideways: it follows the finger, then finishes or springs back.
  const [dragX] = useState(() => new Animated.Value(0));
  const [dragY] = useState(() => new Animated.Value(0));
  const firstCreator = recipe.creator.id;
  useEffect(() => {
    setCreator(firstCreator);
    prefetchCreator(firstCreator);
  }, [firstCreator, setCreator, prefetchCreator]);

  // Only Home is a feed. From anywhere else it's just the one you opened (owner, 2026-12-24).
  const feed =
    layer?.feed && home.data ? inPlace([], [...home.data.picks, ...home.data.latest]) : [];
  const [pages, setPages] = useState(() =>
    feed.some((r) => r.id === recipe.id) ? feed : [recipe, ...feed],
  );
  const list = inPlace(pages, feed);
  if (list.length !== pages.length) setPages(list);
  const [first] = useState(() => list.findIndex((r) => r.id === recipe.id));
  /** The video that plays: from when its page is there. */
  const [index, setIndex] = useState(first);
  /** Where the feed last stood still. Everything that isn't the video itself waits for that. */
  const [rest, setRest] = useState(first);
  const on = useRef({ page: first, rest: first, since: 0, row: false });
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(late.current), []);
  const settleIn = (ms: number) => {
    clearTimeout(late.current);
    late.current = setTimeout(settle, ms);
  };
  const settle = () => {
    clearTimeout(late.current);
    const { page } = on.current;
    if (page === on.current.rest) return;
    on.current.rest = page;
    setRest(page);
    if (list[page]) layer?.onPage(list[page]);
    if (page > list.length - 5) loadMore(home)();
    const creator = list[page]?.creator.id;
    if (creator) {
      setCreator(creator);
      prefetchCreator(creator);
    }
  };

  // Taken in your hand or closed before it's quiet: what you see is what goes home.
  useEffect(() => layer?.settleBy(settle));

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
      const way = sidewaysSwipe(translationX, velocityX);
      if (way === 'back' && router.canGoBack()) {
        // The pop carries on from where the finger left it.
        router.back();
        return;
      }
      if (way === 'creator') {
        go(router, `/creator/${creatorId ?? recipe.creator.id}`, translationX);
        // Back in place by the time you come back.
        setTimeout(() => dragX.setValue(0), 500);
        return;
      }
      springHome();
    })
    .onFinalize((_, success) => {
      if (!success) springHome();
    });
  // Swipe down on the feed's very first video (there's none before it): it follows the finger and
  // shrinks, then goes back (into its card, when opened from Home) or springs back if let go early.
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
  // In the layer the video comes loose in your hand instead, and it can fly home: to the right, down on
  // the feed's first video, and up or down where there's no feed.
  const swipes = layer
    ? Gesture.Race(
        layer.drag(!layer.feed ? 'any' : index === 0 ? 'down' : 'right'),
        sideways.activeOffsetX(-20).failOffsetX(12),
      )
    : Gesture.Race(sideways, down);
  const stage = layer ? 'flex-1' : 'flex-1 bg-scrim';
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
        <View className={stage}>
          <Animated.View style={dragged}>
            <Player recipe={recipe} />
          </Animated.View>
        </View>
      </GestureDetector>
    );
  }

  return (
    <GestureDetector gesture={swipes}>
      <View className={stage}>
        <Animated.View style={dragged}>
          <OnVideo>
            <FeedPager
              first={first}
              still={scrubbing}
              onPage={(i) => {
                const now = Date.now();
                on.current = {
                  ...on.current,
                  page: i,
                  since: now,
                  row: now - on.current.since < ROW,
                };
                setIndex(i);
                setRest((was) => middleFor(i, was));
                settleIn(SETTLED);
              }}
              onHold={() => clearTimeout(late.current)}
              onLet={() => settleIn(SETTLED)}
              onRest={() => (on.current.row ? settleIn(QUIET) : settle())}>
              {list.map((r, i) => (
                <View key={r.id} className={layer ? 'flex-1' : 'flex-1 bg-background'}>
                  {!isMounted(i, index, rest, layer?.only) ? null : blocked.some(
                      (b) => b.id === r.creator.id,
                    ) ? (
                    <BlockedNote name={r.creator.name} />
                  ) : (
                    <Player recipe={r} active={i === index} />
                  )}
                </View>
              ))}
            </FeedPager>
          </OnVideo>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
