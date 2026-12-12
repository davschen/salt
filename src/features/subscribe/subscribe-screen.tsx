import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCreator, useMe } from '@/data';
import { Avatar, Button, ConfirmButton, Divider, Icon, IconButton, Text } from '@/ui';

/** A year costs eight months: annual plans mean one card fee instead of twelve, and fans stay. */
const YEAR_IN_MONTHS = 8;

/**
 * /subscribe/[id] (modal): subscribe to a creator, monthly or yearly, or cancel. No charge yet:
 * the server grants access (pretend checkout) until Stripe Checkout replaces it.
 */
export function SubscribeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: creator } = useCreator(id);
  const me = useMe();
  const [plan, setPlan] = useState<'month' | 'year'>('month');
  const [error, setError] = useState('');
  if (!creator) return <View className="flex-1 bg-background" />;

  const subscribed = me.subscriptions.includes(id);
  const yearly = creator.price * YEAR_IN_MONTHS;
  const plans = [
    { key: 'month' as const, label: `$${creator.price} a month`, note: 'Cancel anytime' },
    {
      key: 'year' as const,
      label: `$${yearly} a year`,
      note: `Save ${Math.round((1 - YEAR_IN_MONTHS / 12) * 100)}%`,
    },
  ];
  // Closes once the server confirms; a failure stays here and says so.
  const done = (action: () => Promise<void>) => () =>
    void action().then(
      () => router.back(),
      () => setError("That didn't go through. Try again."),
    );

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
      <View className="items-end px-5">
        <IconButton icon={X} label="Close" variant="secondary" onPress={() => router.back()} />
      </View>
      <View className="flex-1 gap-3 px-5 pt-6">
        <Avatar name={creator.name} size="lg" />
        <Text variant="title">{creator.name}</Text>
        <Text tone="muted">
          {subscribed
            ? "You're subscribed. Every recipe, full videos and cook mode."
            : 'Every recipe, full videos and cook mode.'}
        </Text>
      </View>

      {subscribed ? (
        <View className="gap-2 px-5">
          <ConfirmButton
            size="lg"
            variant="secondary"
            label="Cancel subscription"
            confirmLabel="Tap again to cancel"
            onConfirm={done(() => me.unsubscribe(id))}
          />
          {error ? (
            <Text variant="label" tone="muted" className="text-center">
              {error}
            </Text>
          ) : null}
        </View>
      ) : (
        <>
          <Divider />
          {plans.map((p, k) => (
            <View key={p.key}>
              {k > 0 ? <Divider strength="subtle" inset={20} /> : null}
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: plan === p.key }}
                onPress={() => setPlan(p.key)}
                className="flex-row items-center px-5 py-3.5">
                <View className="flex-1">
                  <Text>{p.label}</Text>
                  <Text variant="caption" tone="subtle">
                    {p.note}
                  </Text>
                </View>
                {plan === p.key ? <Icon icon={Check} size={20} /> : null}
              </Pressable>
            </View>
          ))}
          <Divider />
          <View className="gap-2 px-5 pt-4">
            <Button size="lg" label="Subscribe" onPress={done(() => me.subscribe(id, plan))} />
            {error ? (
              <Text variant="label" tone="muted" className="text-center">
                {error}
              </Text>
            ) : null}
            <Text variant="caption" tone="subtle" className="text-center">
              Sample: no charge. Payment runs through Stripe on the web later.
            </Text>
          </View>
        </>
      )}
    </View>
  );
}
