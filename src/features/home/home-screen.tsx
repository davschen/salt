import { useSignedIn } from '@/lib/use-signed-in';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, SectionList, useWindowDimensions, View } from 'react-native';

import { jumped, useFeed, useHasNews, usePendingUploads, type Recipe } from '@/data';
import { useMuted } from '@/lib/sound';
import { loadMore } from '@/lib/more';
import { useLayers } from '@/lib/recipe-layer';
import { goToGallery } from '@/lib/tab-motion';
import { Skeleton } from '@/ui';

import { CookedSheet } from './cooked-sheet';
import { EndCap } from './end-cap';
import { RecipeCard } from './recipe-card';
import { mostShown } from './most-shown';
import { BANNER, SectionBanners, SectionHead, type SectionSpot } from './section-heads';
import { TopBar } from './top-bar';

const List = Animated.createAnimatedComponent(
  SectionList<Recipe, { title: string; subtitle: string }>,
);

/**
 * Home: the launchpad. Sections ("Salt picks", "New on Salt") open with a head in the feed (the
 * salt cube over the serif title and a line), which hands over to a banner pinned under the top bar
 * while you're in that section. Full-bleed recipe cards, ending in "Make the next one".
 */
/** A card counts as on screen when at least half of it shows. */
const VISIBLE = { itemVisiblePercentThreshold: 50 };

export function HomeScreen() {
  const router = useRouter();
  const feed = useFeed();
  const { data } = feed;
  const [muted, toggleMuted] = useMuted('browsing');
  const [cooksFor, setCooksFor] = useState<Recipe | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [scrollY] = useState(() => new Animated.Value(0));
  // Measured heights (section heads by title, cards by id), to know where each section starts.
  const [heights, setHeights] = useState<Record<string, number>>({});
  const { width } = useWindowDimensions();
  const measure = (key: string) => (h: number) =>
    setHeights((all) => (all[key] === h ? all : { ...all, [key]: h }));

  const guard = useSignedIn();
  const hasNews = useHasNews();
  const newRecipe = guard(() => goToGallery(router));
  // Your posts the server's list doesn't have yet lead "New on salt".
  const byRecipe = usePendingUploads((s) => s.byRecipe);
  const listed = new Set(data ? [...data.picks, ...data.latest].map((r) => r.id) : []);
  const posting = Object.values(byRecipe)
    .map((post) => post.recipe)
    .filter((r) => !listed.has(r.id))
    .reverse();
  const sections = data
    ? [
        { title: 'Salt picks', subtitle: 'Chosen by us this week', data: data.picks },
        {
          title: 'New on Salt',
          subtitle: 'Fresh from creators',
          data: [...posting, ...data.latest],
        },
      ].filter((s) => s.data.length > 0)
    : [];
  // Each section's top in the scrolled content: the heads and cards before it (cards not yet
  // drawn are estimated from the screen width).
  const spots: SectionSpot[] = [];
  let y = 0;
  for (const section of sections) {
    const height = heights[`head:${section.title}`] ?? (spots.length ? BANNER : 248);
    spots.push({
      title: section.title,
      subtitle: section.subtitle,
      top: y,
      height,
      hero: spots.length === 0,
    });
    y += height;
    for (const r of section.data) y += heights[r.id] ?? width * 1.25 + 190;
  }

  // Just published: scroll to the post, its top right under the pinned banner. The list only
  // knows the height of cards it has drawn, so this repeats as they're measured, until all the
  // cards above are (or you scroll yourself).
  const list = useRef<SectionList<Recipe, { title: string; subtitle: string }>>(null);
  const jumpTo = usePendingUploads((s) => s.jumpTo);
  // Or a recipe is open over Home and you swiped to another: its card, so it can fly home there.
  const flown = useLayers((s) => {
    const open = s.layers.find((l) => l.page === 'home' && l.state === 'open');
    return open?.moved ? open.at : null;
  });
  const goal = jumpTo ?? flown;
  const target = sections.findIndex((s) => s.data.some((r) => r.id === goal));
  const before = target < 0 ? [] : sections.slice(0, target).flatMap((s) => s.data);
  const own = target < 0 ? [] : sections[target].data;
  const above = own.slice(
    0,
    own.findIndex((r) => r.id === goal),
  );
  const jumpY =
    target < 0
      ? null
      : above.reduce(
          (sum, r) => sum + (heights[r.id] ?? 0),
          spots[target].top + spots[target].height - BANNER,
        );
  const settled =
    target >= 0 && jumpTo !== null && [...before, ...above].every((r) => heights[r.id]);
  const [contentHeight, setContentHeight] = useState(0);
  useEffect(() => {
    if (jumpY === null) return;
    list.current?.getScrollResponder()?.scrollTo({ y: jumpY, animated: false });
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
  const front = usePathname() === '/';
  const [most, setMost] = useState<string | null>(null);
  const [room, setRoom] = useState(0);
  const heard = most && onScreen.includes(most) ? most : onScreen[0];
  const videos = sections.flatMap((section, i) => {
    let top = spots[i].top + spots[i].height;
    return section.data.map((r) => {
      const video = { id: r.id, top, height: width * 1.25 };
      top += heights[r.id] ?? width * 1.25 + 190;
      return video;
    });
  });

  return (
    <View className="flex-1 bg-background">
      <TopBar
        onNew={newRecipe}
        hasNews={hasNews}
        onNews={guard(() => router.push('/notifications'))}
        onSearch={() => router.push('/search')}
        lined={scrolled}
      />
      {data ? null : <FeedSkeleton />}
      <View className="flex-1" style={data ? undefined : { display: 'none' }}>
        <List
          ref={list}
          onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
          onContentSizeChange={(_w, h) => setContentHeight(h)}
          onScrollBeginDrag={jumped}
          sections={sections}
          keyExtractor={(r) => r.id}
          stickySectionHeadersEnabled={false}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
              const { y } = e.nativeEvent.contentOffset;
              setScrolled(y > 0);
              setMost(mostShown(videos, y, room));
            },
          })}
          scrollEventThrottle={16}
          // Like Instagram: cards about a screen away are let go, so a video starts over from
          // the top when you come back to it; nearer ones stay loaded, waiting, until on screen.
          windowSize={3}
          viewabilityConfig={VISIBLE}
          onViewableItemsChanged={onViewable}
          renderSectionHeader={({ section }) => (
            <SectionHead
              title={section.title}
              subtitle={section.subtitle}
              hero={sections[0]?.title === section.title}
              top={spots.find((s) => s.title === section.title)?.top ?? 0}
              scrollY={scrollY}
              onHeight={measure(`head:${section.title}`)}
            />
          )}
          // Spacing on Home (design system 14): every card and section ends with the same 48.
          renderItem={({ item }) => (
            <View className="pb-12" onLayout={(e) => measure(item.id)(e.nativeEvent.layout.height)}>
              <RecipeCard
                recipe={item}
                // Only a card mostly on screen plays its video.
                active={onScreen.includes(item.id)}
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
        <SectionBanners spots={spots} scrollY={scrollY} />
      </View>
      <CookedSheet recipe={cooksFor} onClose={() => setCooksFor(null)} />
    </View>
  );
}

/** Home before the feed arrives: a section label and two cards, in the cards' own spacing. */
function FeedSkeleton() {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading recipes"
      className="flex-1">
      <View className="gap-1 px-5 pt-6 pb-5">
        <Skeleton className="h-12 w-12 rounded-sm" />
        <Skeleton className="h-10 w-48 rounded-sm" />
        <Skeleton className="h-5 w-40 rounded-full" />
      </View>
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
