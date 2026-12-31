import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type FlatList } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goesOn, jumped, useFeed, useHasNews, usePendingUploads, type Recipe } from '@/data';
import { loadMore } from '@/lib/more';
import { NotHere } from '@/lib/not-here';
import { TAIL, useBlurIn } from '@/lib/page';
import { usePull } from '@/lib/pull';
import { useLayers } from '@/lib/recipe-layer';
import { useMuted } from '@/lib/sound';
import { goToGallery } from '@/lib/tab-motion';
import { useScreenReader } from '@/lib/use-screen-reader';
import { useSignedIn } from '@/lib/use-signed-in';
import { Skeleton, TopBlur } from '@/ui';

import { CookedSheet } from './cooked-sheet';
import { EndCap } from './end-cap';
import { BAR, useHidingBar } from './hiding-bar';
import { mostlyCovered, mostShown } from './most-shown';
import { RecipeCard } from './recipe-card';
import { TopBar } from './top-bar';

/** A card counts as on screen when at least half of it shows. */
const VISIBLE = { itemVisiblePercentThreshold: 50 };
/** The other main pages. */
const TABS = ['/calendar', '/profile', '/gallery'];

/**
 * Home: one feed, the newest first (owner, 2026-12-29), full-bleed recipe cards ending in "Make the next one".
 * The bar lies over its top and gets out of the way as you scroll down (`useHidingBar`); what goes under it and the
 * clock is blurred (`TopBlur`), so both can be read over a video.
 */
export function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const feed = useFeed();
  const { data } = feed;
  const [muted, toggleMuted] = useMuted('browsing');
  const [cooksFor, setCooksFor] = useState<Recipe | null>(null);
  // Measured heights of cards, by id, to know where each one is.
  const [heights, setHeights] = useState<Record<string, number>>({});
  const measure = (id: string) => (h: number) =>
    setHeights((all) => (all[id] === h ? all : { ...all, [id]: h }));

  const guard = useSignedIn();
  const hasNews = useHasNews();
  const newRecipe = guard(() => goToGallery(router));
  // Your posts the server's list doesn't have yet come first.
  const byRecipe = usePendingUploads((s) => s.byRecipe);
  const listed = new Set(data?.map((r) => r.id));
  const posting = Object.values(byRecipe)
    .map((post) => post.recipe)
    .filter((r) => !listed.has(r.id))
    .reverse();
  const recipes = data ? [...posting, ...data] : [];

  // Just published: scroll to the post, its top right under the bar. The list only knows the height of cards it
  // has drawn, so this repeats as they're measured, until all the cards above are (or you scroll yourself).
  const list = useRef<FlatList<Recipe>>(null);
  const jumpTo = usePendingUploads((s) => s.jumpTo);
  // Or a recipe is open over Home and you swiped to another: its card, so it can fly home there.
  const flown = useLayers((s) => {
    const open = s.layers.find((l) => l.page === 'home' && l.state === 'open');
    return open?.moved ? open.at : null;
  });
  const goal = recipes.findIndex((r) => r.id === (jumpTo ?? flown));
  const above = recipes.slice(0, Math.max(0, goal));
  const jumpY = goal < 0 ? null : above.reduce((sum, r) => sum + (heights[r.id] ?? 0), 0);
  const settled = goal >= 0 && jumpTo !== null && above.every((r) => heights[r.id]);
  const [contentHeight, setContentHeight] = useState(0);
  useEffect(() => {
    if (jumpY === null) return;
    list.current?.scrollToOffset({ offset: jumpY, animated: false });
    if (!settled || !jumpTo) return;
    const done = setTimeout(jumped, 600);
    return () => clearTimeout(done);
  }, [jumpY, settled, jumpTo, contentHeight]);

  // The cards mostly on screen (their videos play; the rest wait). One unchanging callback for
  // the list, so it lives in state.
  const [onScreen, setOnScreen] = useState<string[]>([]);
  const [onViewable] = useState(
    () =>
      ({ viewableItems }: { viewableItems: { item?: { id?: string } | null }[] }) =>
        setOnScreen(viewableItems.flatMap((v) => (v.item?.id ? [v.item.id] : []))),
  );

  // With the sound on you hear one: the video that shows most, and only while Home is in front.
  const path = usePathname();
  const front = path === '/';
  const [most, setMost] = useState<string | null>(null);
  // The list doesn't know the bar lies over its top: a card that's mostly under it isn't on screen.
  const [under, setUnder] = useState<string | null>(null);
  const playing = onScreen.filter((id) => id !== under);
  const heard = most && playing.includes(most) ? most : playing[0];
  const [room, setRoom] = useState(0);
  // Cards not yet drawn are estimated from the screen's width.
  const cards: { id: string; top: number; height: number }[] = [];
  let top = insets.top + BAR;
  for (const { id } of recipes) {
    const height = heights[id] ?? width * 1.25 + 190;
    cards.push({ id, top, height });
    top += height;
  }
  const clock = insets.top;
  const where = useRef({ cards, room, width, clock });
  useEffect(() => {
    where.current = { cards, room, width, clock };
  });
  const [seen] = useState(() => (y: number, hidden: number) => {
    const { cards, room, width, clock } = where.current;
    const bar = Math.max(clock, clock + BAR - hidden);
    const videos = cards.map((c) => ({ ...c, height: width * 1.25 }));
    setMost(mostShown(videos, y + bar, room - bar));
    setUnder(mostlyCovered(cards, y + bar));
  });
  const reads = useScreenReader();
  const bar = useHidingBar(clock + BAR, !data || goal >= 0 || reads || TABS.includes(path), seen);

  const blurred = useBlurIn(bar.y);
  // Under the bar, which stays where it is meanwhile.
  const pull = usePull([['home']], clock + BAR);
  // Nothing came at all: it loads by itself once it can.
  const { isError, refetch } = feed;
  useEffect(() => {
    if (data || !isError) return;
    let here = true;
    void goesOn().then(() => here && void refetch());
    return () => {
      here = false;
    };
  }, [data, isError, refetch]);

  return (
    <View className="flex-1 bg-background">
      {data ? null : (
        <ScrollView refreshControl={pull} contentContainerStyle={{ flexGrow: 1 }}>
          <NotHere what="page" asked={feed} loading={<FeedSkeleton top={clock + BAR} />} />
        </ScrollView>
      )}
      <View className="flex-1" style={data ? undefined : { display: 'none' }}>
        <Animated.FlatList
          ref={list}
          refreshControl={data ? pull : undefined}
          onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
          onContentSizeChange={(_w, h) => setContentHeight(h)}
          onScrollBeginDrag={jumped}
          data={recipes}
          keyExtractor={(r) => r.id}
          onScroll={bar.onScroll}
          // Room for the bar, always as much: no card moves when it does.
          contentContainerStyle={{ paddingTop: clock + BAR }}
          scrollIndicatorInsets={{ top: clock + BAR }}
          // Like Instagram: cards about a screen away are let go, so a video starts over from
          // the top when you come back to it; nearer ones stay loaded, waiting, until on screen.
          windowSize={3}
          viewabilityConfig={VISIBLE}
          onViewableItemsChanged={onViewable}
          // Spacing on Home (design system 14): every card ends with the same 48.
          renderItem={({ item }) => (
            <View className="pb-12" onLayout={(e) => measure(item.id)(e.nativeEvent.layout.height)}>
              <RecipeCard
                recipe={item}
                // Only a card mostly on screen plays its video.
                active={playing.includes(item.id)}
                muted={muted}
                heard={front && item.id === heard}
                onToggleMute={toggleMuted}
                onOpenCooks={() => setCooksFor(item)}
              />
            </View>
          )}
          onEndReached={loadMore(feed)}
          onEndReachedThreshold={2}
          ListFooterComponent={
            !data ? undefined : feed.hasNextPage ? <CardSkeleton /> : <EndCap onNew={newRecipe} />
          }
        />
      </View>
      {/* Behind the clock while the bar is away. */}
      <TopBlur height={clock + TAIL} style={blurred} />
      <TopBar
        onNew={newRecipe}
        hasNews={hasNews}
        onNews={guard(() => router.push('/notifications'))}
        onSearch={() => router.push('/search')}
        hidden={bar.hidden}
        y={bar.y}
      />
      <CookedSheet recipe={cooksFor} onClose={() => setCooksFor(null)} />
    </View>
  );
}

/** Home before the feed arrives: two cards, in the cards' own spacing. */
function FeedSkeleton({ top }: { top: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading recipes"
      className="flex-1"
      style={{ paddingTop: top }}>
      {[0, 1].map((i) => (
        <CardSkeleton key={i} />
      ))}
    </View>
  );
}

/** Where a card will be. */
function CardSkeleton() {
  return (
    <View className="pb-12">
      <Skeleton className="aspect-[4/5] w-full" />
      <View className="gap-1 px-5 pt-2">
        <View className="h-11 flex-row items-center gap-2">
          <Skeleton className="h-6 w-6 rounded-full" />
          <Skeleton className="h-3.5 w-28 rounded-full" />
        </View>
        <Skeleton className="h-8 w-3/4 rounded-sm" />
        <View className="h-11 flex-row items-center gap-4">
          <Skeleton className="h-7 w-12 rounded-full" />
          <Skeleton className="h-7 w-32 rounded-full" />
        </View>
      </View>
    </View>
  );
}
