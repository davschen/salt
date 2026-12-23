import { useState } from 'react';
import { View } from 'react-native';

import { errorText, logEvent, payoutSession, useMe, type PayoutSession } from '@/data';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { Button, Divider, Sheet, Text, toast } from '@/ui';

import { StripeSignUp } from './stripe-sign-up';

const NEEDS = [
  'Your name, address and date of birth',
  'The last four digits of your SSN',
  'A bank account for the money',
];
/** iOS shows one sheet at a time: ours has to be gone first. */
const GONE = 500;
/** Stripe can take a few seconds to say yes after the last step. */
const LOOKS = 4;
const EVERY = 2000;

const wait = (ms: number) => new Promise((next) => setTimeout(next, ms));

/**
 * Mounted once at the root: a sheet that says what you'll need, then Stripe's sign-up inside the
 * app, in our look. Stripe's own page opens instead when that can't be had or doesn't load.
 */
export function PayoutsFlow() {
  const { open, done, close } = usePayoutsFlow();
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const checkPayouts = useMe((m) => m.checkPayouts);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<PayoutSession | null>(null);

  const say = (ready: boolean) => {
    if (ready) toast('Payouts are set up');
    done(ready ? '' : 'Not finished yet. You can carry on where you left off.');
  };
  const failed = (e: unknown) => {
    logEvent('error', 'payouts', `set up failed: ${errorText(e)}`);
    done('Couldn’t reach Stripe. Try again.');
  };
  /** Stripe's own page, in a browser sheet. */
  const page = () => setUpPayouts().then(say, failed);

  const begin = async () => {
    setBusy(true);
    const found = await payoutSession().catch((e: unknown) => {
      logEvent('error', 'payouts', `no session: ${errorText(e)}`);
      return null;
    });
    if (found) {
      close();
      await wait(GONE);
      setSession(found);
    } else {
      await page();
      close();
    }
    setBusy(false);
  };
  const left = async () => {
    setSession(null);
    try {
      let ready = false;
      for (let look = 0; look < LOOKS && !ready; look++) {
        if (look) await wait(EVERY);
        ready = await checkPayouts();
      }
      say(ready);
    } catch (e) {
      failed(e);
    }
  };

  return (
    <>
      <Sheet open={open} onClose={close} label="Set up payouts">
        <View className="gap-4 pt-1">
          <View className="gap-1 px-5">
            <Text variant="heading">Set up payouts</Text>
            <Text tone="muted">It takes a few minutes. Have these ready:</Text>
          </View>
          <View>
            {NEEDS.map((need) => (
              <View key={need}>
                <Divider on="surface" strength="subtle" />
                <Text className="px-5 py-3">{need}</Text>
              </View>
            ))}
            <Divider on="surface" strength="subtle" />
          </View>
          <Text variant="caption" tone="subtle" className="px-5">
            Stripe keeps these details, not salt.
          </Text>
          <View className="px-5">
            <Button label="Continue" size="lg" loading={busy} onPress={() => void begin()} />
          </View>
        </View>
      </Sheet>
      {session ? (
        <StripeSignUp
          session={session}
          onExit={() => void left()}
          onFail={(why) => {
            logEvent('error', 'payouts', `sign-up didn’t load: ${why}`);
            setSession(null);
            void wait(GONE).then(page);
          }}
        />
      ) : null}
    </>
  );
}
