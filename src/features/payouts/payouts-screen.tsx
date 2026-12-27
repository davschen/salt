import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { CodeFirst, errorText, logEvent, payoutSession, type PayoutSession } from '@/data';
import { Button, Text } from '@/ui';

import { AskCode } from './ask-code';
import { StripePayouts } from './stripe-parts';

/** /payouts: what's been paid out and when, and your bank account: Stripe's own page, in our look.
 * Whoever holds an unlocked phone could send the money somewhere else, so it takes a new code (`AskCode`). */
export function PayoutsScreen() {
  const [session, setSession] = useState<PayoutSession | null>(null);
  const [trouble, setTrouble] = useState(false);
  const [tries, setTries] = useState(0);
  /** Where the code goes that they have to type first. */
  const [codeTo, setCodeTo] = useState('');
  const color = useCSSVariable('--color-text') as string | undefined;

  useEffect(() => {
    let live = true;
    payoutSession(true)
      .catch((e: unknown) => {
        if (e instanceof CodeFirst) return e;
        logEvent('error', 'payouts', `no session for payouts: ${errorText(e)}`);
        return null;
      })
      .then((found) => {
        if (!live) return;
        if (found instanceof CodeFirst) return setCodeTo(found.email);
        setSession(found);
        setTrouble(!found);
      });
    return () => {
      live = false;
    };
  }, [tries]);

  const again = () => {
    setTrouble(false);
    setSession(null);
    setTries(tries + 1);
  };
  if (codeTo)
    return (
      <AskCode
        email={codeTo}
        onDone={() => {
          setCodeTo('');
          again();
        }}
      />
    );
  if (trouble)
    return (
      <View className="flex-1 items-start gap-4 bg-background px-5 pt-5">
        <Text tone="muted">Couldn’t reach Stripe.</Text>
        <Button size="sm" variant="secondary" label="Try again" onPress={again} />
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
