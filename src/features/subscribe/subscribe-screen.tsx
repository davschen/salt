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
 * /subscribe/[id] (modal): subscribe to a creator, monthly or yearly, or cancel. Payment happens
 * on Stripe's page in the browser; access arrives from the server once Stripe confirms. A
 * cancelled subscription runs to the end of what's paid and says when.
 */
export function SubscribeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: creator } = useCreator(id);
  const me = useMe();
  const [plan, setPlan] = useState<'month' | 'year'>('month');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!creator) return <View className="flex-1 bg-background" />;

  const subscribed = me.subscriptions.includes(id);
  const ends = me.ending[id];
  const endDate = ends
    ? new Date(ends).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
    : '';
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
  const done = (action: () => Promise<void>) => () => {
    setBusy(true);
    void action()
      .finally(() => setBusy(false))
      .then(
        () => router.back(),
        () => setError("That didn't go through. Try again."),
      );
  };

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
          {ends
            ? `Your subscription ends ${endDate}. Everything stays open until then.`
            : subscribed
              ? "You're subscribed. Every recipe, full videos and cook mode."
              : 'Every recipe, full videos and cook mode.'}
        </Text>
      </View>

      {ends ? null : subscribed ? (
        <View className="gap-2 px-5">
          <ConfirmButton
            size="lg"
            variant="secondary"
            label="Cancel subscription"
            confirmLabel="Tap again to cancel"
            loading={busy}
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
            <Button
              size="lg"
              label="Subscribe"
              loading={busy}
              onPress={done(() => me.subscribe(id, plan))}
            />
            {error ? (
              <Text variant="label" tone="muted" className="text-center">
                {error}
              </Text>
            ) : null}
            <Text variant="caption" tone="subtle" className="text-center">
              {"Payment opens on Stripe's secure page. Cancel anytime."}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}
