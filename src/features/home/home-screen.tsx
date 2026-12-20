import { useSignedIn } from '@/lib/use-signed-in';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Animated, SectionList, useWindowDimensions, View } from 'react-native';

import { useFeed, type Recipe } from '@/data';
import { Skeleton } from '@/ui';

import { CookedSheet } from './cooked-sheet';
import { EndCap } from './end-cap';
import { RecipeCard } from './recipe-card';
import { SectionBanners, SectionHead, type SectionSpot } from './section-heads';
import { TopBar } from './top-bar';

const List = Animated.createAnimatedComponent(
  SectionList<Recipe, { title: string; subtitle: string }>,
);

/**
 * Home: the launchpad. Sections ("Salt picks", "New on salt") open with a head in the feed (the
 * claw over the serif title and a line), which hands over to a banner pinned under the top bar
 * while you're in that section. Full-bleed recipe cards, ending in "Make the next one".
 */
export function HomeScreen() {
  const router = useRouter();
  const { data } = useFeed();
  const [muted, setMuted] = useState(true);
  const [cooksFor, setCooksFor] = useState<Recipe | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [scrollY] = useState(() => new Animated.Value(0));
  // Measured heights (section heads by title, cards by id), to know where each section starts.
  const [heights, setHeights] = useState<Record<string, number>>({});
  // Only the card most on screen plays its video; the rest show their still frame. A list
  // needs one unchanging callback for this, hence useState.
  const [onScreen, setOnScreen] = useState<string | null>(null);
  const [viewability] = useState(() => ({
    viewabilityConfig: { itemVisiblePercentThreshold: 60 },
    // Section heads count as items here too: only recipes can play.
    onViewableItemsChanged: ({ viewableItems }: { viewableItems: { item?: { id?: string } }[] }) =>
      setOnScreen((now) => {
        const ids = viewableItems.flatMap((v) => (v.item?.id ? [v.item.id] : []));
        // Keep the one playing while it's still on screen, so nothing jumps between two.
        return now && ids.includes(now) ? now : (ids[0] ?? null);
      }),
  }));
  const { width } = useWindowDimensions();
  const measure = (key: string) => (h: number) =>
    setHeights((all) => (all[key] === h ? all : { ...all, [key]: h }));

  const guard = useSignedIn();
  const newRecipe = guard(() => router.navigate('/gallery'));
  const sections = data
    ? [
        { title: 'Salt picks', subtitle: 'Chosen by us this week', data: data.picks },
        { title: 'New on salt', subtitle: 'Fresh from creators', data: data.latest },
      ].filter((s) => s.data.length > 0)
    : [];
  // Each section's top in the scrolled content: the heads and cards before it (cards not yet
  // drawn are estimated from the screen width).
  const spots: SectionSpot[] = [];
  let y = 0;
  for (const section of sections) {
    const height = heights[`head:${section.title}`] ?? 160;
    spots.push({ title: section.title, subtitle: section.subtitle, top: y, height });
    y += height;
    for (const r of section.data) y += heights[r.id] ?? width * 1.25 + 190;
  }

  return (
    <View className="flex-1 bg-background">
      <TopBar onNew={newRecipe} onSearch={() => router.push('/search')} lined={scrolled} />
      {data ? null : <FeedSkeleton />}
      <View className="flex-1" style={data ? undefined : { display: 'none' }}>
        <List
          sections={sections}
          keyExtractor={(r) => r.id}
          stickySectionHeadersEnabled={false}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: true,
            listener: (e: { nativeEvent: { contentOffset: { y: number } } }) =>
              setScrolled(e.nativeEvent.contentOffset.y > 0),
          })}
          scrollEventThrottle={16}
          viewabilityConfig={viewability.viewabilityConfig}
          onViewableItemsChanged={viewability.onViewableItemsChanged}
          renderSectionHeader={({ section }) => (
            <SectionHead
              title={section.title}
              subtitle={section.subtitle}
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
                playing={item.id === onScreen}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                onOpenCooks={() => setCooksFor(item)}
              />
            </View>
          )}
          ListFooterComponent={data ? <EndCap onNew={newRecipe} /> : undefined}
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
        <View key={i} className="pb-12">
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
      ))}
    </View>
  );
}
