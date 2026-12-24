import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { errorText, logEvent, payoutSession, type PayoutSession } from '@/data';
import { Button, Text } from '@/ui';

import { StripePayouts } from './stripe-parts';

/** /payouts: what's been paid out and when, and your bank account: Stripe's own page, in our look. */
export function PayoutsScreen() {
  const [session, setSession] = useState<PayoutSession | null>(null);
  const [trouble, setTrouble] = useState(false);
  const [tries, setTries] = useState(0);
  const color = useCSSVariable('--color-text') as string | undefined;

  useEffect(() => {
    let live = true;
    payoutSession(true)
      .catch((e: unknown) => {
        logEvent('error', 'payouts', `no session for payouts: ${errorText(e)}`);
        return null;
      })
      .then((found) => {
        if (!live) return;
        setSession(found);
        setTrouble(!found);
      });
    return () => {
      live = false;
    };
  }, [tries]);

  if (trouble)
    return (
      <View className="flex-1 items-start gap-4 bg-background px-5 pt-5">
        <Text tone="muted">Couldn’t reach Stripe.</Text>
        <Button
          size="sm"
          variant="secondary"
          label="Try again"
          onPress={() => {
            setTrouble(false);
            setSession(null);
            setTries(tries + 1);
          }}
        />
      </View>
    );
  return (
    <View className="flex-1 bg-background">
      {session ? (
        <StripePayouts
          session={session}
          onFail={(why) => {
            logEvent('error', 'payouts', `payouts didn’t load: ${why}`);
            setTrouble(true);
          }}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={color} accessibilityLabel="Loading" />
        </View>
      )}
    </View>
  );
}
