import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';

import { useCreator, useMe } from '@/data';
import { useFollowFlow } from '@/lib/follow-flow';
import { askPhone, lookAtPhone, offeredNews, usePhoneNews } from '@/lib/phone-news';
import { hearFrom } from '@/lib/quiet';
import { go } from '@/lib/recipe-layer';
import { Avatar, Button, Divider, Sheet, Text, toast, Toggle } from '@/ui';

/**
 * Mounted once at the root: after you follow a creator, a drawer says you're following. One with
 * paid recipes offers a subscription, with a switch for news of them; for anyone else it asks,
 * once ever, whether you'd like to know when they post. Whoever has said yes to the phone's own
 * question already (also for a cook timer) isn't asked again: a toast says they'll hear. "Not
 * now" (or swiping it away) keeps the follow. State: `@/lib/follow-flow`.
 */
export function FollowFlow() {
  const { creatorId, close } = useFollowFlow();
  const id = creatorId ?? '';
  const router = useRouter();
  const subscribed = useMe((m) => m.subscriptions.includes(id));
  const { data: creator } = useCreator(id);
  const { says, offered } = usePhoneNews();
  // All news of new recipes can be off, or this person's.
  const kindOff = useMe((m) => m.newsOff.includes('recipe'));
  const quiet = useMe((m) => m.quiet.includes(id));
  const offer = Boolean(creator && !subscribed && creator.hasPaid);
  const ask = Boolean(creator && !offer && says === 'ask' && !offered && !kindOff);

  // What the phone says can have changed in Settings.
  useEffect(() => {
    if (creatorId) void lookAtPhone();
  }, [creatorId]);
  const settled = creatorId !== null && creator?.id === id && says !== null && !offer && !ask;
  const tell = useEffectEvent(() => {
    if (says === 'yes' && !kindOff && !quiet && creator)
      toast(`You’ll hear when ${creator.name} posts`, {
        label: 'Turn off',
        onPress: () => {
          void hearFrom(id, false);
          toast(`Turned off for ${creator.name}`);
        },
      });
    close();
  });
  useEffect(() => {
    if (settled) tell();
  }, [settled]);

  /** True once their news will reach this phone. */
  const hear = async () => {
    if (says !== 'yes' && !(await askPhone())) {
      toast('You’ll still see it in the bell');
      return;
    }
    if (kindOff)
      await useMe
        .getState()
        .setNews('recipe', true)
        .catch(() => undefined);
    if (quiet) await hearFrom(id, true);
  };

  return (
    <Sheet
      open={creatorId !== null && (offer || ask)}
      onClose={() => {
        if (ask) offeredNews();
        close();
      }}
      label={offer ? 'Subscribe' : 'Following'}>
      {creator ? (
        <View className="gap-3 px-5">
          <Avatar name={creator.name} size="lg" />
          <View className="gap-1">
            <Text variant="heading">{`You're following ${creator.name}`}</Text>
            <Text tone="muted">
              {offer
                ? 'Subscribe for every recipe, full videos and cook mode. Cancel anytime.'
                : 'Want to know when they post a recipe?'}
            </Text>
          </View>
          {offer ? (
            <View>
              <Divider on="surface" strength="subtle" />
              <View className="min-h-14 flex-row items-center gap-3">
                <Text className="flex-1">Tell me when they post</Text>
                <Toggle
                  label="Tell me when they post"
                  value={says === 'yes' && !kindOff && !quiet}
                  onChange={(on) => void (on ? hear() : hearFrom(id, false))}
                />
              </View>
              <Divider on="surface" strength="subtle" />
            </View>
          ) : null}
          <View className="gap-2 pt-1">
            {offer ? (
              <Button
                size="lg"
                label={`Subscribe · $${creator.price}/month`}
                onPress={() => {
                  close();
                  go(router, `/subscribe/${creator.id}`);
                }}
              />
            ) : (
              <Button
                size="lg"
                label="Tell me"
                onPress={() =>
                  // Once the phone has its answer the drawer goes, and a toast says what happens.
                  void askPhone().then((yes) => {
                    if (!yes) toast('You’ll still see it in the bell');
                  })
                }
              />
            )}
            <Button
              size="lg"
              variant="secondary"
              label="Not now"
              onPress={() => {
                if (ask) offeredNews();
                close();
              }}
            />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
