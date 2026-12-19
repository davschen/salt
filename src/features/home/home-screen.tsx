import { useSignedIn } from '@/lib/use-signed-in';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SectionList, View } from 'react-native';

import { useFeed, type Recipe } from '@/data';
import { Skeleton, Text } from '@/ui';

import { CookedSheet } from './cooked-sheet';
import { EndCap } from './end-cap';
import { Mark } from './mark';
import { RecipeCard } from './recipe-card';
import { TopBar } from './top-bar';

/**
 * Home: the launchpad. Sections ("Salt picks", "New on salt") open with a serif headline and the
 * claw, over full-bleed recipe cards, ending in "Make the next one".
 */
export function HomeScreen() {
  const router = useRouter();
  const { data } = useFeed();
  const [muted, setMuted] = useState(true);
  const [cooksFor, setCooksFor] = useState<Recipe | null>(null);
  const [scrolled, setScrolled] = useState(false);

  const guard = useSignedIn();
  const newRecipe = guard(() => router.navigate('/gallery'));
  const sections = data
    ? [
        { title: 'Salt picks', subtitle: 'Chosen by us this week', data: data.picks },
        { title: 'New on salt', subtitle: 'Fresh from creators', data: data.latest },
      ].filter((s) => s.data.length > 0)
    : [];

  return (
    <View className="flex-1 bg-background">
      <TopBar onNew={newRecipe} onSearch={() => router.push('/search')} lined={scrolled} />
      {data ? null : <FeedSkeleton />}
      <SectionList
        style={data ? undefined : { display: 'none' }}
        sections={sections}
        keyExtractor={(r) => r.id}
        stickySectionHeadersEnabled={false}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={32}
        renderSectionHeader={({ section }) => (
          <SectionHead title={section.title} subtitle={section.subtitle} />
        )}
        // Spacing on Home (design system 14): every card and section ends with the same 48.
        renderItem={({ item }) => (
          <View className="pb-12">
            <RecipeCard
              recipe={item}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onOpenCooks={() => setCooksFor(item)}
            />
          </View>
        )}
        ListFooterComponent={data ? <EndCap onNew={newRecipe} /> : undefined}
      />
      <CookedSheet recipe={cooksFor} onClose={() => setCooksFor(null)} />
    </View>
  );
}

/**
 * A section's headline (design system 14): the claw on the left, as tall as the two lines
 * beside it; the serif title over one muted line, 2 apart. 32 above, 20 below.
 */
function SectionHead({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View accessibilityRole="header" className="flex-row items-center gap-3.5 px-5 pt-8 pb-5">
      <Mark size={64} colorToken="--color-text" />
      <View className="flex-1 gap-0.5">
        <Text variant="title">{title}</Text>
        <Text tone="muted">{subtitle}</Text>
      </View>
    </View>
  );
}

/** Home before the feed arrives: a section label and two cards, in the cards' own spacing. */
function FeedSkeleton() {
  return (
    <View accessible accessibilityLabel="Loading recipes" className="flex-1">
      <View className="flex-row items-center gap-3.5 px-5 pt-8 pb-5">
        <Skeleton className="h-16 w-16 rounded-sm" />
        <View className="flex-1 gap-0.5">
          <Skeleton className="h-10 w-48 rounded-sm" />
          <Skeleton className="h-5 w-40 rounded-full" />
        </View>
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
