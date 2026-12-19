import { useSignedIn } from '@/lib/use-signed-in';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SectionList, View } from 'react-native';

import { useFeed, type Recipe } from '@/data';
import { Divider, Skeleton, Text } from '@/ui';

import { CookedSheet } from './cooked-sheet';
import { EndCap } from './end-cap';
import { RecipeCard } from './recipe-card';
import { TopBar } from './top-bar';

/**
 * Home: the launchpad. Sticky category labels ("Salt picks", "New on salt") over full-bleed
 * recipe cards, ending in "Make the next one".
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
        { title: 'Salt picks', data: data.picks },
        { title: 'New on salt', data: data.latest },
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
        stickySectionHeadersEnabled
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={32}
        renderSectionHeader={({ section }) => (
          <View>
            <View className="bg-surface px-5 py-3">
              <Text variant="label" tone="muted">
                {section.title}
              </Text>
            </View>
            <Divider />
          </View>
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

/** Home before the feed arrives: a section label and two cards, in the cards' own spacing. */
function FeedSkeleton() {
  return (
    <View accessible accessibilityLabel="Loading recipes" className="flex-1">
      <View className="bg-surface px-5 py-3">
        <Skeleton className="h-4 w-20 rounded-full" />
      </View>
      <Divider />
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
