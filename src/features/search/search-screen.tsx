import { useRouter } from 'expo-router';
import { ArrowLeft, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useSearch } from '@/data';
import { Avatar, Divider, Icon, IconButton, SampleMedia, Text } from '@/ui';

/**
 * Search: a field for recipes, ingredients and creators, with matching creators and recipes
 * below it. Results come from the data layer as you type.
 */
export function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const { data, isLoading } = useSearch(query);
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;

  const recipes = data?.recipes ?? [];
  const creators = data?.creators ?? [];
  const trimmed = query.trim();
  const empty = trimmed !== '' && !isLoading && recipes.length === 0 && creators.length === 0;

  return (
    <View className="flex-1 bg-background">
      <View
        className="flex-row items-center gap-2 px-3 pb-3"
        style={{ paddingTop: insets.top + 8 }}>
        <IconButton icon={ArrowLeft} label="Back" iconSize={24} onPress={() => router.back()} />
        <View className="h-11 flex-1 flex-row items-center gap-2 rounded-full border border-surface-subtle bg-surface px-4">
          <Icon icon={Search} size={20} tone="subtle" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus
            returnKeyType="search"
            placeholder="Recipes, ingredients, creators"
            placeholderTextColor={placeholder}
            className="flex-1 font-body text-body text-text"
          />
        </View>
      </View>

      <Divider />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {trimmed === '' ? (
          <Text tone="muted" className="px-5 pt-5">
            Try “chicken”, “miso” or “Priya”.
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
                      onPress={() => router.push(`/recipe/${r.id}`)}
                      className="flex-row items-center gap-3 px-5 py-3">
                      <View className="h-17.5 w-14 overflow-hidden rounded-sm bg-secondary">
                        <SampleMedia hue={r.media.hue} />
                      </View>
                      <View className="flex-1">
                        <Text variant="label" numberOfLines={2}>
                          {r.title}
                        </Text>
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
