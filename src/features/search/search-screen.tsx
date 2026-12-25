import { Stack, useRouter } from 'expo-router';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useCreatorsToFollow, useMe, useSearch } from '@/data';
import { useFollow } from '@/lib/follow-flow';
import { useSignedIn } from '@/lib/use-signed-in';
import { loadMore, nearEnd } from '@/lib/more';
import { openRecipe } from '@/lib/recipe-layer';
import { RecipePicture, RecipeTitle } from '@/lib/recipe-picture';
import { Avatar, Button, Divider, Skeleton, Text, Thumb } from '@/ui';

/**
 * Search: a field for recipes, ingredients and creators, with matching creators and recipes
 * below it. Results come from the data layer as you type.
 */
export function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  /** The next page of what's found. */
  const more = useRef<(() => void) | null>(null);
  const text = useCSSVariable('--color-text') as string;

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
        onScroll={(e) => nearEnd(() => more.current?.())(e)}
        scrollEventThrottle={100}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {query.trim() ? <Results query={query} more={more} /> : <CreatorList />}
      </ScrollView>
    </View>
  );
}

/** Asked this long after the last letter, not at every one (ms). */
const PAUSE = 200;
const headed = 'px-5 pt-5 pb-2';

/** What matches. Only there while there are words, so each search begins with its gray rows. */
function Results({ query, more }: { query: string; more: Ref<() => void> }) {
  const router = useRouter();
  const words = query.trim();
  const [asked, setAsked] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setAsked(words), PAUSE);
    return () => clearTimeout(id);
  }, [words]);
  const found = useSearch(asked);
  useImperativeHandle(more, () => loadMore(found));
  const { data, isError, refetch } = found;
  if (!data)
    return isError ? (
      <View className="items-start gap-3 px-5 pt-5">
        <Text tone="muted">Couldn’t search. Check your connection.</Text>
        <Button size="sm" variant="secondary" label="Try again" onPress={() => refetch()} />
      </View>
    ) : (
      <Loading heading="Recipes" rows={4} picture="h-17.5 w-14 rounded-sm" />
    );
  const { recipes, creators } = data;
  if (!recipes.length && !creators.length)
    return (
      <Text tone="muted" className="px-5 pt-5">
        Nothing for “{data.words}”.
      </Text>
    );
  return (
    <>
      {creators.length > 0 ? (
        <>
          <Text variant="label" tone="muted" className={headed}>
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
          <Text variant="label" tone="muted" className={headed}>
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
  );
}

/** The rows of a list that's still on its way. */
function Loading({
  heading,
  rows,
  picture,
  follow = false,
}: {
  heading: string;
  rows: number;
  /** The picture's size and corners. */
  picture: string;
  /** With the button at the end. */
  follow?: boolean;
}) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Text variant="label" tone="muted" className={headed}>
        {heading}
      </Text>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i}>
          {i > 0 ? <Divider strength="subtle" /> : null}
          <View className="flex-row items-center gap-3 px-5 py-3">
            <Skeleton className={picture} />
            <View className="flex-1 gap-2">
              <Skeleton className="h-3.5 w-1/2 rounded-full" />
              <Skeleton className="h-3 w-1/4 rounded-full" />
            </View>
            {follow ? <Skeleton className="h-9 w-20 rounded-full" /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Before you type: who there is, who you don't follow yet first, and how much they've posted. */
function CreatorList() {
  const router = useRouter();
  const guard = useSignedIn();
  const follow = useFollow();
  const following = useMe((m) => m.following);
  const { data: list, isPending } = useCreatorsToFollow();
  if (isPending)
    return <Loading heading="Creators" rows={3} picture="h-10 w-10 rounded-full" follow />;
  if (!list?.length) return null;
  return (
    <>
      <Text variant="label" tone="muted" className={headed}>
        Creators
      </Text>
      {list.map(({ creator: { id, name, photo }, recipes }, i) => {
        const on = following.includes(id);
        return (
          <View key={id}>
            {i > 0 ? <Divider strength="subtle" /> : null}
            <View className="flex-row items-center gap-3 px-5">
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${name}'s page`}
                onPress={() => router.push(`/creator/${id}`)}
                className="flex-1 flex-row items-center gap-3 py-3">
                <Avatar name={name} photo={photo} size="md" />
                <View className="flex-1">
                  <Text variant="label" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text variant="caption" tone="subtle">
                    {recipes === 1 ? '1 recipe' : `${recipes} recipes`}
                  </Text>
                </View>
              </Pressable>
              <Button
                label={on ? 'Following' : 'Follow'}
                accessibilityLabel={`${on ? 'Following' : 'Follow'} ${name}`}
                accessibilityState={{ selected: on }}
                size="sm"
                variant={on ? 'primary' : 'secondary'}
                onPress={guard(() => follow(id))}
              />
            </View>
          </View>
        );
      })}
    </>
  );
}
