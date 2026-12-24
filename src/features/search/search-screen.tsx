import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useSearch } from '@/data';
import { loadMore, nearEnd } from '@/lib/more';
import { openRecipe } from '@/lib/recipe-layer';
import { RecipePicture, RecipeTitle } from '@/lib/recipe-picture';
import { Avatar, Divider, Text, Thumb } from '@/ui';

/**
 * Search: a field for recipes, ingredients and creators, with matching creators and recipes
 * below it. Results come from the data layer as you type.
 */
export function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const found = useSearch(query);
  const { data, isLoading } = found;
  const text = useCSSVariable('--color-text') as string;

  const recipes = data?.recipes ?? [];
  const creators = data?.creators ?? [];
  const trimmed = query.trim();
  const empty = trimmed !== '' && !isLoading && recipes.length === 0 && creators.length === 0;

  return (
    <View className="flex-1 bg-background">
      {/* The native search field, in the native header. */}
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: 'Recipes, ingredients, creators',
            autoFocus: true,
            hideWhenScrolling: false,
            tintColor: text,
            textColor: text,
            onChangeText: (e) => setQuery(e.nativeEvent.text),
          },
        }}
      />

      <ScrollView
        onScroll={nearEnd(loadMore(found))}
        scrollEventThrottle={100}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {trimmed === '' ? (
          <Text tone="muted" className="px-5 pt-5">
            Try “chicken”, “onigiri” or “Priya”.
          </Text>
        ) : empty ? (
          <Text tone="muted" className="px-5 pt-5">
            Nothing for “{query}”.
          </Text>
        ) : (
          <>
            {creators.length > 0 ? (
              <>
                <Text variant="label" tone="muted" className="px-5 pt-5 pb-2">
                  Creators
                </Text>
                {creators.map((c, i) => (
                  <View key={c.id}>
                    {i > 0 ? <Divider strength="subtle" /> : null}
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`${c.name}'s page`}
                      onPress={() => router.push(`/creator/${c.id}`)}
                      className="flex-row items-center gap-3 px-5 py-3">
                      <Avatar name={c.name} size="sm" />
                      <View className="flex-1">
                        <Text variant="label">{c.name}</Text>
                        <Text variant="caption" tone="subtle">
                          ${c.price}/month
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                ))}
              </>
            ) : null}

            {recipes.length > 0 ? (
              <>
                <Text variant="label" tone="muted" className="px-5 pt-5 pb-2">
                  Recipes
                </Text>
                {recipes.map((r, i) => (
                  <View key={r.id}>
                    {i > 0 ? <Divider strength="subtle" /> : null}
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`Open ${r.title}`}
                      onPress={() => void openRecipe(router, 'search', r)}
                      className="flex-row items-center gap-3 px-5 py-3">
                      <RecipePicture
                        page="search"
                        id={r.id}
                        radius={8}
                        className="h-17.5 w-14 rounded-sm">
                        <Thumb poster={r.media.poster} />
                      </RecipePicture>
                      <View className="flex-1">
                        <RecipeTitle page="search" id={r.id} size={14}>
                          <Text variant="label" numberOfLines={2}>
                            {r.title}
                          </Text>
                        </RecipeTitle>
                        <Text variant="caption" tone="subtle">
                          {r.creator.name}
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
