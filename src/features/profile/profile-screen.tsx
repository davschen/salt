import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCreator, useCreatorRecipes, useMe } from '@/data';
import { useAppearance } from '@/lib/appearance';
import { TAB_BAR_CLEARANCE } from '@/lib/layout';
import { Avatar, Button, ConfirmButton, Divider, Text } from '@/ui';

import { SubscriptionRow } from './subscription-row';

const APPEARANCE_OPTIONS = [
  ['system', 'System'],
  ['light', 'Light'],
  ['dark', 'Dark'],
] as const;

/** The Profile tab: your recipes, earnings, subscriptions, appearance and sign out. */
export function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const signedIn = useMe((m) => m.signedIn);
  const name = useMe((m) => m.name);
  const payoutsReady = useMe((m) => m.payoutsReady);
  const subscriptions = useMe((m) => m.subscriptions);
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const [payoutsBusy, setPayoutsBusy] = useState(false);
  const signOut = useMe((m) => m.signOut);
  const myId = useMe((m) => m.id);
  const { data: recipes = [] } = useCreatorRecipes(myId);
  const { data: mine } = useCreator(myId);
  const subscribers = mine?.subscribers ?? 0;
  const [appearance, setAppearance] = useAppearance();

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + TAB_BAR_CLEARANCE,
      }}>
      {signedIn ? (
        <>
          <View className="gap-3 px-5 py-5">
            <Avatar name={name} size="xl" />
            <Text variant="title">{name}</Text>
          </View>
          <Divider />

          <View className="gap-3 px-5 py-5">
            <Text variant="label" tone="muted">
              My recipes
            </Text>
            {recipes.length === 0 ? (
              <>
                <Text tone="muted">Nothing posted yet.</Text>
                <Button
                  label="New recipe"
                  size="sm"
                  icon={Plus}
                  className="self-start"
                  onPress={() => router.push('/create')}
                />
              </>
            ) : (
              recipes.map((recipe) => (
                <Pressable
                  key={recipe.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/recipe/${recipe.id}`)}
                  className="gap-1">
                  <Text variant="body-strong" numberOfLines={1}>
                    {recipe.title}
                  </Text>
                  <Text variant="caption" tone="subtle">
                    {`${recipe.likes} likes · ${recipe.cookCount} cooked it · ${
                      recipe.access === 'paid' ? 'Paid' : 'Free'
                    }`}
                  </Text>
                </Pressable>
              ))
            )}
          </View>
          <Divider />

          {recipes.some((r) => r.access === 'paid') ? (
            <>
              <View className="gap-3 px-5 py-5">
                <Text variant="label" tone="muted">
                  Earnings
                </Text>
                <View className="flex-row">
                  <View className="flex-1">
                    <Text variant="caption" tone="subtle">
                      Subscribers
                    </Text>
                    <Text variant="heading">{subscribers}</Text>
                  </View>
                  <View className="flex-1">
                    <Text variant="caption" tone="subtle">
                      This month
                    </Text>
                    <Text variant="heading">{`$${(subscribers * (mine?.price ?? 0) * 0.9).toFixed(2)}`}</Text>
                  </View>
                </View>
                <Text tone="muted">You keep 90% of what subscribers pay, minus card fees.</Text>
                {payoutsReady ? (
                  <Text variant="caption" tone="subtle">
                    Payouts are set up.
                  </Text>
                ) : (
                  <Button
                    label="Set up payouts"
                    size="sm"
                    variant="secondary"
                    className="self-start"
                    loading={payoutsBusy}
                    onPress={() => {
                      setPayoutsBusy(true);
                      void setUpPayouts()
                        .catch(() => undefined)
                        .finally(() => setPayoutsBusy(false));
                    }}
                  />
                )}
              </View>
              <Divider />
            </>
          ) : null}

          <View className="gap-3 px-5 py-5">
            <Text variant="label" tone="muted">
              Subscriptions
            </Text>
            {subscriptions.length === 0 ? (
              <Text tone="muted">{"You don't subscribe to anyone yet."}</Text>
            ) : (
              subscriptions.map((id, i) => (
                <View key={id}>
                  {i > 0 ? <Divider strength="subtle" /> : null}
                  <SubscriptionRow creatorId={id} />
                </View>
              ))
            )}
          </View>
          <Divider />

          <View className="gap-3 px-5 py-5">
            <Text variant="label" tone="muted">
              Appearance
            </Text>
            <View className="flex-row gap-2" accessibilityRole="radiogroup">
              {APPEARANCE_OPTIONS.map(([value, label]) => (
                <Button
                  key={value}
                  label={label}
                  size="sm"
                  variant={appearance === value ? 'primary' : 'secondary'}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: appearance === value }}
                  onPress={() => setAppearance(value)}
                />
              ))}
            </View>
          </View>
          <Divider />

          <View className="gap-3 px-5 py-5">
            <ConfirmButton
              label="Sign out"
              confirmLabel="Tap again to sign out"
              size="sm"
              variant="secondary"
              className="self-start"
              onConfirm={signOut}
            />
          </View>
        </>
      ) : (
        <View className="gap-3 px-5 pt-6">
          <Text variant="title">Profile</Text>
          <Text tone="muted">Sign in to post recipes, follow creators and keep your saves.</Text>
          <Button label="Sign in" className="self-start" onPress={() => router.push('/sign-in')} />
        </View>
      )}
    </ScrollView>
  );
}
