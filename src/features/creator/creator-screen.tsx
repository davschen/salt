import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Bell, BellOff, ChevronLeft, Lock, LockOpen } from 'lucide-react-native';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dateOf, linkedUntil, useCreator, useCreatorRecipes, useMe } from '@/data';
import { CardDeclined } from '@/lib/card-declined';
import { useFollow } from '@/lib/follow-flow';
import { HeaderName } from '@/lib/header-name';
import { loadMore, nearEnd } from '@/lib/more';
import { barItem } from '@/lib/native-header';
import { Page } from '@/lib/page';
import { NotHere } from '@/lib/not-here';
import { hearFrom } from '@/lib/quiet';
import { BlockedNote, safetyItems } from '@/lib/safety-flow';
import { useSignedIn } from '@/lib/use-signed-in';
import type { OverPageProps } from '@/lib/over-page';
import { go, openRecipe } from '@/lib/recipe-layer';
import { RecipePicture, RecipeTitle } from '@/lib/recipe-picture';
import { usePull } from '@/lib/pull';
import {
  Avatar,
  Badge,
  Button,
  Divider,
  MediaTile,
  Menu,
  type MenuItem,
  NativeIconButton,
  Skeleton,
  SkeletonGrid,
  Text,
  toast,
} from '@/ui';

/** iOS's own bar under the clock. */
const BAR = 54;

/**
 * iPhone's own buttons keep telling VoiceOver the place they had before the page slid in, until something moves
 * them inside it: one pixel, as it arrives.
 */
const nudge = (there = false) => (there ? 0 : StyleSheet.hairlineWidth);

/**
 * Creator page: their header and follow/subscribe actions over a two-column grid of their
 * recipes, each opening the recipe page. `over`: it lies over a video (`over-page.ts`), without the
 * system's bar, so it draws the same one itself.
 */
export function CreatorScreen({
  creatorId,
  over = false,
  there = false,
  onBack,
  from = 0,
  onAt,
}: Partial<Omit<OverPageProps, 'over'>> & {
  /** Whose page; defaults to the route's id. */
  creatorId?: string;
  over?: boolean;
} = {}) {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!over) return <CreatorPage id={creatorId ?? id} />;
  return (
    <View className="flex-1">
      <CreatorPage id={creatorId ?? id} {...{ over, there, from, onAt }} />
      <View className="absolute left-4" style={{ top: insets.top + nudge(there) }}>
        <NativeIconButton
          symbol="chevron.backward"
          icon={ChevronLeft}
          label="Back"
          onPress={() => onBack?.()}
        />
      </View>
    </View>
  );
}

function CreatorPage({
  id,
  over,
  there,
  from,
  onAt,
}: {
  id: string;
  over?: boolean;
  there?: boolean;
  from?: number;
  onAt?: (y: number) => void;
}) {
  /** Several creators' pages can be open at once, the same one twice too. */
  const place = `creator ${useId()}`;
  /** Space above the header, under the bar. */
  const top = 8;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  /** Under the system's bar the page makes its own room (`Page`). */
  const edge = over ? insets.top + BAR : undefined;
  const guard = useSignedIn();
  const follow = useFollow();
  const me = useMe();
  const asked = useCreator(id);
  const { data: creator } = asked;
  const posted = useCreatorRecipes(id);
  const pull = usePull(
    [
      ['creator', id],
      ['posted', id],
    ],
    edge,
  );
  const { data: loaded, total } = posted;
  const recipes = loaded ?? [];

  const blocked = me.blocked.find((b) => b.id === id);
  if (blocked) return <BlockedNote name={blocked.name} />;

  if (!creator)
    return (
      <NotHere
        what="page"
        asked={asked}
        loading={
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Loading"
            className="flex-1 bg-background">
            <Page edge={edge} scrollEnabled={false}>
              <View className="items-center gap-5 px-5 pb-5" style={{ paddingTop: top }}>
                <Skeleton className="h-24 w-24 rounded-full" />
                <View className="items-center gap-2">
                  <Skeleton className="h-9 w-48 rounded-sm" />
                  <Skeleton className="h-4 w-64 rounded-full" />
                  <Skeleton className="h-3.5 w-36 rounded-full" />
                </View>
              </View>
              <Divider />
              <SkeletonGrid />
            </Page>
          </View>
        }
      />
    );

  const following = me.following.includes(id);
  const subscribed = me.subscriptions.includes(id);
  const declined = me.declined.includes(id);
  // A paying Substack fan the creator imported: free here until the bridge ends.
  const bridge = subscribed ? null : linkedUntil(me, id);

  const quiet = me.quiet.includes(id);
  const hearItem: MenuItem = {
    icon: quiet ? Bell : BellOff,
    symbol: quiet ? 'bell' : 'bell.slash',
    label: quiet ? 'Turn on notifications' : 'Turn off notifications',
    onPress: () => {
      void hearFrom(id, quiet);
      toast(quiet ? `You’ll hear when ${creator.name} posts` : `Turned off for ${creator.name}`);
    },
  };
  const options = (
    <Menu
      variant="native"
      glass
      label={`Options for ${creator.name}`}
      items={[
        ...(following ? [hearItem] : []),
        ...safetyItems({ kind: 'person', id, who: creator }, guard),
      ]}
    />
  );
  const more = nearEnd(loadMore(posted));
  const page = (
    <Page
      edge={edge}
      from={from}
      refreshControl={pull}
      onScroll={(e) => {
        more(e);
        onAt?.(e.nativeEvent.contentOffset.y);
      }}>
      {over || id === me.id ? null : <Stack.Screen options={barItem('Right', options)} />}
      {declined ? (
        <View style={{ paddingTop: top }}>
          <CardDeclined creator={{ id, name: creator.name }} className="px-5 pt-2 pb-4" />
          <Divider />
        </View>
      ) : null}
      {/* Centred, on two spacing values: 20 between groups (avatar, who they are, actions,
          and below), 8 inside a group (name, bio, counts). */}
      <View className="items-center gap-5 px-5 pb-5" style={{ paddingTop: declined ? 20 : top }}>
        <Avatar name={creator.name} size="xl" />
        <View className="items-center gap-2">
          <HeaderName name={creator.name} caption={!creator.bio} />
          {creator.bio ? (
            <Text tone="muted" className="text-center">
              {creator.bio}
            </Text>
          ) : null}
          <Text variant="caption" tone="subtle" className="text-center">
            {`${total} ${total === 1 ? 'recipe' : 'recipes'} · ${creator.subscribers} subscribers`}
          </Text>
        </View>

        {id === me.id ? null : (
          // Subscribing includes following, so a subscriber sees one control. Subscribe shows only
          // once the creator has something paid to offer.
          <View className="flex-row justify-center gap-2">
            {bridge ? (
              <View className="items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  label="Member via Substack"
                  onPress={() => go(router, `/subscribe/${id}`)}
                />
                <Text variant="caption" tone="subtle">
                  {`Free on Salt until ${dateOf(bridge.slice(0, 10)).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}`}
                </Text>
              </View>
            ) : subscribed ? (
              <Button
                size="sm"
                variant="secondary"
                label={me.unpaid.includes(id) ? 'Manage' : 'Subscribed'}
                onPress={() => go(router, `/subscribe/${id}`)}
              />
            ) : (
              <>
                <Button
                  size="sm"
                  label={following ? 'Following' : 'Follow'}
                  accessibilityState={{ selected: following }}
                  variant={following ? 'primary' : 'secondary'}
                  onPress={guard(() => follow(id))}
                />
                {creator.hasPaid ? (
                  <Button
                    size="sm"
                    label={`Subscribe · $${creator.price}/month`}
                    onPress={guard(() => go(router, `/subscribe/${id}`))}
                  />
                ) : null}
              </>
            )}
          </View>
        )}
      </View>

      <Divider />

      {!loaded ? (
        <SkeletonGrid />
      ) : recipes.length === 0 ? (
        <Text tone="muted" className="px-5 pt-5">
          No recipes yet.
        </Text>
      ) : (
        <View className="flex-row flex-wrap">
          {recipes.map((recipe, i) => (
            <MediaTile
              key={recipe.id}
              index={i}
              poster={recipe.media.poster}
              title={recipe.title}
              badge={
                recipe.access === 'paid' ? (
                  <Badge label="Paid" icon={Lock} />
                ) : (
                  <Badge label="Free" tone="dark" icon={LockOpen} />
                )
              }
              frame={(media, className) => (
                <RecipePicture page={place} id={recipe.id} className={className}>
                  {media}
                </RecipePicture>
              )}
              titleFrame={(title) => (
                <RecipeTitle page={place} id={recipe.id} size={14} onVideo>
                  {title}
                </RecipeTitle>
              )}
              onPress={() => void openRecipe(router, place, recipe)}
            />
          ))}
        </View>
      )}
    </Page>
  );
  if (!over) return page;
  return (
    <>
      {page}
      {id === me.id ? null : (
        <View className="absolute right-4" style={{ top: insets.top + nudge(there) }}>
          {options}
        </View>
      )}
    </>
  );
}
