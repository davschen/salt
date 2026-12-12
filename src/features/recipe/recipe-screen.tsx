import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useRecipe } from '@/data';
import { OnVideo } from '@/ui';

import { Player } from './player';

/** /recipe/[id]: loads the recipe, then plays it. */
export function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe } = useRecipe(id);
  return recipe ? (
    <Player recipe={recipe} />
  ) : (
    <OnVideo>
      <View className="flex-1 bg-background" />
    </OnVideo>
  );
}
