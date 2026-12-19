import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useFeed, usePrefetchCreator, useRecipe, type Recipe } from '@/data';
import { useNowPlaying } from '@/lib/now-playing';
import { OnVideo } from '@/ui';

import { FeedPager } from './feed-pager';
import { Player } from './player';

/**
 * /recipe/[id]: the recipe full screen, then the rest of your feed below it, like TikTok. Swipe
 * up for the next video (the page follows your finger); only the one on screen plays, and only
 * it and its neighbours are mounted. Swiping left shows its creator (the page beside, see the
 * recipe layout).
 */
export function RecipeFeed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe } = useRecipe(id);
  const { data: feed } = useFeed();
  const setCreator = useNowPlaying((s) => s.setCreator);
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

  if (list.length === 1) return <Player recipe={recipe} />;

  return (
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
  );
}
