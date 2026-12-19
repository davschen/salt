import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRecipe } from '@/data';
import { useNowPlaying } from '@/lib/now-playing';

import { CreatorScreen } from './creator-screen';

/** The page beside the full-screen player: whoever made the recipe on screen. */
export function NowPlayingCreator() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data: recipe } = useRecipe(id);
  const playing = useNowPlaying((s) => s.creatorId);
  const creatorId = playing ?? recipe?.creator.id;
  if (!creatorId) return <View className="flex-1 bg-background" />;
  // Under the player's transparent header: clear the back button.
  return <CreatorScreen creatorId={creatorId} top={insets.top + 52} />;
}
