import { Stack, useRouter } from 'expo-router';
import { SlidersHorizontal, Wallet } from 'lucide-react-native';
import { useEffect } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { markNewsSeen, today, useNews, type News } from '@/data';
import { loadMore, nearEnd } from '@/lib/more';
import { barItem } from '@/lib/native-header';
import { usePhoneNews } from '@/lib/phone-news';
import { openRecipe } from '@/lib/recipe-layer';
import { RecipePicture } from '@/lib/recipe-picture';
import { timeAgo } from '@/lib/time';
import { Avatar, Button, Divider, Icon, NativeIconButton, Skeleton, Text, Thumb } from '@/ui';

import { useOpenNews } from './open-news';

/** /notifications, from the bell on Home: what's happened, newest first. Each opens its own page. */
export function NewsScreen() {
  const router = useRouter();
  const openNews = useOpenNews();
  const insets = useSafeAreaInsets();
  const list = useNews();
  const { data: news, isFetching } = list;
  const refused = usePhoneNews((p) => p.says === 'no');
  // Only once it's loaded: what's new keeps its mark while you look.
  const loaded = Boolean(news) && !isFetching;
  useEffect(() => {
    if (loaded) void markNewsSeen().catch(() => undefined);
  }, [loaded]);

  const isToday = (n: News) => dayOf(n.at) === today();
  const groups = [
    { title: 'Today', items: news?.filter(isToday) ?? [] },
    { title: 'Earlier', items: news?.filter((n) => !isToday(n)) ?? [] },
  ].filter((g) => g.items.length);

  return (
    <ScrollView
      className="flex-1 bg-background"
      onScroll={nearEnd(loadMore(list))}
      scrollEventThrottle={100}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Stack.Screen
        options={barItem(
          'Right',
          <NativeIconButton
            symbol="slider.horizontal.3"
            icon={SlidersHorizontal}
            label="Choose what you get"
            onPress={() => router.push('/notification-settings')}
          />,
        )}
      />
      <Divider />
      {refused ? (
        <View className="mx-5 mt-4 gap-2.5 rounded-lg border border-surface-subtle bg-surface p-4">
          <Text variant="body-strong">Your phone doesn’t show these</Text>
          <Text tone="muted">
            You’ll still find them here. To see them on your lock screen, allow salt in Settings.
          </Text>
          <Button
            size="sm"
            variant="secondary"
            label="Open Settings"
            className="self-start"
            onPress={() => void Linking.openSettings()}
          />
        </View>
      ) : null}
      {news ? null : <Loading />}
      {groups.map((group) => (
        <View key={group.title} className="pt-5.5">
          <Text variant="label" tone="muted" className="px-5 pb-1">
            {group.title}
          </Text>
          {group.items.map((n) => (
            <Row
              key={n.id}
              news={n}
              onPress={() => {
                const { kind, recipe, commentId } = n;
                if (kind === 'recipe' && recipe) {
                  const { id, poster } = recipe;
                  void openRecipe(router, 'news', { id, media: { poster } }, n.id);
                } else openNews({ kind, recipeId: recipe?.id, commentId });
              }}
            />
          ))}
        </View>
      ))}
      {news && !news.length ? (
        <Text tone="muted" className="p-5">
          Nothing yet. New recipes from people you follow show up here.
        </Text>
      ) : null}
    </ScrollView>
  );
}

/** The day something happened, where you are, as `today()` writes it. */
const dayOf = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

const dollars = (n = 0) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Words, those in bold marked. */
function wordsOf(n: News): { bold?: boolean; text: string }[] {
  const name = { bold: true, text: n.person?.name ?? 'Someone' };
  switch (n.kind) {
    case 'recipe':
      return [name, { text: ' posted ' }, { bold: true, text: n.recipe?.title ?? 'a recipe' }];
    case 'reply':
      return n.text === undefined
        ? [name, { text: ' answered you. Subscribe to read it' }]
        : [name, { text: ` replied to you: “${n.text}”` }];
    case 'comment': {
      const [verb, about] = [
        n.text?.includes('?') ? 'asked' : 'wrote',
        n.step ? `step ${n.step} of ` : '',
      ];
      return [
        name,
        { text: ` ${verb} about ${about}` },
        { bold: true, text: n.recipe?.title ?? 'your recipe' },
        { text: `: “${n.text ?? ''}”` },
      ];
    }
    case 'subscriber':
      return n.others
        ? [
            name,
            { text: ' and ' },
            { bold: true, text: n.others === 1 ? '1 other' : `${n.others} others` },
            { text: ' subscribed to you' },
          ]
        : [name, { text: ' subscribed to you' }];
    case 'payout':
      return [{ bold: true, text: dollars(n.amount) }, { text: ' is on its way to your bank' }];
    case 'payoutNeeds':
      return [{ text: 'Stripe needs a bit more from you to keep your payouts coming' }];
  }
}

function Row({ news: n, onPress }: { news: News; onPress: () => void }) {
  const words = wordsOf(n);
  const ago = timeAgo(n.at);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${n.isNew ? 'New. ' : ''}${words.map((w) => w.text).join('')}. ${ago}`}
      onPress={onPress}
      className="flex-row gap-3 px-5 py-3.5">
      {n.isNew ? <View className="absolute top-7.5 left-1.5 h-2 w-2 rounded-full bg-like" /> : null}
      {n.person ? (
        <Avatar name={n.person.name} photo={n.person.photo} size="sm" />
      ) : (
        <View className="h-9 w-9 items-center justify-center rounded-full border border-secondary-subtle bg-secondary">
          <Icon icon={Wallet} size={16} />
        </View>
      )}
      <Text className="flex-1" numberOfLines={4}>
        {words.map((w, i) => (
          <Text key={i} variant={w.bold ? 'body-strong' : 'body'}>
            {w.text}
          </Text>
        ))}
        <Text variant="caption" tone="subtle">
          {/* Kept together on one line. */}
          {`  ${ago.replaceAll(' ', '\u00a0')}`}
        </Text>
      </Text>
      {n.kind === 'recipe' ? (
        <RecipePicture page="news" id={n.id} radius={8} className="h-14 w-11 rounded-sm">
          <Thumb poster={n.recipe?.poster} iconSize={16} />
        </RecipePicture>
      ) : null}
    </Pressable>
  );
}

function Loading() {
  return (
    <View
      className="gap-7 px-5 pt-7"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map((k) => (
        <View key={k} className="flex-row items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="h-4 flex-1 rounded-full" />
        </View>
      ))}
    </View>
  );
}
