import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SectionList, View } from 'react-native';

import { useFeed, type Recipe } from '@/data';
import { Divider, Text } from '@/ui';

import { CookedSheet } from './cooked-sheet';
import { EndCap } from './end-cap';
import { RecipeCard } from './recipe-card';
import { TopBar } from './top-bar';

/** Toggle an id in a set, returning a new set (for likes, saves and follows). */
const toggle = (set: Set<string>, id: string) => {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

/**
 * Home: the launchpad. Sticky category labels ("Salt picks", "New on salt") over full-bleed
 * recipe cards, ending in "Make the next one". Likes, saves and follows are local until the
 * backend exists.
 */
export function HomeScreen() {
  const router = useRouter();
  const { data } = useFeed();
  const [liked, setLiked] = useState(new Set<string>());
  const [saved, setSaved] = useState(new Set<string>());
  const [following, setFollowing] = useState(new Set<string>());
  const [muted, setMuted] = useState(true);
  const [cooksFor, setCooksFor] = useState<Recipe | null>(null);
  const [scrolled, setScrolled] = useState(false);

  const newRecipe = () => router.push('/create');
  const sections = data
    ? [
        { title: 'Salt picks', data: data.picks },
        { title: 'New on salt', data: data.latest },
      ].filter((s) => s.data.length > 0)
    : [];

  return (
    <View className="flex-1 bg-background">
      <TopBar onNew={newRecipe} onSearch={() => {}} lined={scrolled} />
      <SectionList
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
        renderItem={({ item, index }) => (
          <View style={{ paddingTop: index === 0 ? 0 : 40, paddingBottom: 48 }}>
            <RecipeCard
              recipe={item}
              liked={liked.has(item.id)}
              saved={saved.has(item.id)}
              following={following.has(item.creator.id)}
              muted={muted}
              onLike={() => setLiked((s) => toggle(s, item.id))}
              onSave={() => setSaved((s) => toggle(s, item.id))}
              onFollow={() => setFollowing((s) => toggle(s, item.creator.id))}
              onToggleMute={() => setMuted((m) => !m)}
              onOpenCooks={() => setCooksFor(item)}
            />
          </View>
        )}
        renderSectionFooter={({ section }) =>
          section === sections[sections.length - 1] ? null : <View className="h-18" />
        }
        ListFooterComponent={data ? <EndCap onNew={newRecipe} /> : undefined}
      />
      <CookedSheet recipe={cooksFor} onClose={() => setCooksFor(null)} />
    </View>
  );
}
