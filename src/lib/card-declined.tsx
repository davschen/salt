import { useState } from 'react';
import { View } from 'react-native';

import { errorText, logEvent, useMe } from '@/data';
import { Button, Text, toast } from '@/ui';

import { paired } from './sentences';

/**
 * Stripe's page for another card, from wherever a creator's payment was declined. `unpaid`: it was declined when their
 * free trial ended, so the paid recipes are locked until one goes through. Says when it did, and answers with it.
 */
export function useChangeCard(creatorId: string) {
  const declined = useMe((m) => m.declined.includes(creatorId));
  const unpaid = useMe((m) => m.unpaid.includes(creatorId));
  const [busy, setBusy] = useState(false);
  const change = async () => {
    setBusy(true);
    try {
      await useMe.getState().changeCard(creatorId);
      const paid = !useMe.getState().declined.includes(creatorId);
      if (paid) toast(unpaid ? 'Paid. Every recipe is open' : 'Paid. You keep everything');
      return paid;
    } catch (e) {
      logEvent('error', 'card', errorText(e));
      toast('Couldn’t reach Stripe. Check your connection and try again');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { declined, unpaid, busy, change };
}

/**
 * Stripe couldn't charge the card for this creator. They have the recipes for three more weeks (none if they never paid),
 * so it's said wherever they meet them (their page, a paid recipe, your subscriptions) until it's paid; then it goes by itself.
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
  const { declined, unpaid, busy, change } = useChangeCard(creator.id);
  if (!declined) return null;
  const to = unpaid
    ? watching
      ? 'watch it all'
      : `open the recipes from ${creator.name}`
    : watching
      ? 'keep watching'
      : `keep the recipes from ${creator.name}`;
  return (
    <View className={`flex-row items-center gap-3 ${className}`}>
      <Text variant="label" className="flex-1">
        {paired(`Your card didn’t go through. Change it to ${to}.`)}
      </Text>
      <Button size="sm" label="Change card" loading={busy} onPress={() => void change()} />
    </View>
  );
}
