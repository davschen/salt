import { useState } from 'react';
import { View } from 'react-native';

import { errorText, logEvent, useMe } from '@/data';
import { Button, Text, toast } from '@/ui';

import { paired } from './sentences';

/**
 * Stripe couldn't charge the card for this creator. They have the recipes for three more weeks, so it's said wherever
 * they meet them (their page, a paid recipe, your subscriptions) until it's paid; then it goes by itself.
 */
export function CardDeclined({
  creator,
  watching = false,
  className = '',
}: {
  creator: { id: string; name: string };
  /** Over a recipe's video, where there's little room and it's clear whose it is. */
  watching?: boolean;
  className?: string;
}) {
  const declined = useMe((m) => m.declined.includes(creator.id));
  const [busy, setBusy] = useState(false);
  if (!declined) return null;
  const change = async () => {
    setBusy(true);
    try {
      await useMe.getState().changeCard();
      if (!useMe.getState().declined.length) toast('Paid. You keep everything');
    } catch (e) {
      logEvent('error', 'card', errorText(e));
      toast('Couldn’t reach Stripe. Check your connection and try again');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View className={`flex-row items-center gap-3 ${className}`}>
      <Text variant="label" className="flex-1">
        {paired(
          `Your card didn’t go through. Change it to keep ${watching ? 'watching' : `the recipes from ${creator.name}`}.`,
        )}
      </Text>
      <Button size="sm" label="Change card" loading={busy} onPress={() => void change()} />
    </View>
  );
}
