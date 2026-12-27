import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { errorText, logEvent, payoutSession, useMe, type PayoutSession } from '@/data';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { Button, Divider, Sheet, Text, toast } from '@/ui';

import { StripeSignUp } from './stripe-parts';

const NEEDS = [
  'Your name, address and date of birth',
  'The last four digits of your SSN',
  'A bank account for the money',
];
/** How long Stripe's page may take to begin before their own page in the browser opens instead. */
const PATIENCE = 8000;
/** From when its window is up: there's something to see, and to close, so a slow connection gets longer. */
const LONGER = 20_000;
/** Stripe can take a few seconds to say yes after the last step. */
const LOOKS = 4;
const EVERY = 2000;

/** "a bank account" → "A bank account", as Stripe asked for it. */
const line = (need: string) => need.charAt(0).toUpperCase() + need.slice(1);
const wait = (ms: number) => new Promise((next) => setTimeout(next, ms));

/**
 * Mounted once at the root: a sheet that says what you'll need, then Stripe's sign-up inside the
 * app, in our look. Stripe's own page opens instead when that can't be had or doesn't load.
 */
export function PayoutsFlow() {
  const { open, done, close } = usePayoutsFlow();
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const checkPayouts = useMe((m) => m.checkPayouts);
  // Set up before, and Stripe wants something more: only that is asked for.
  const again = useMe((m) => m.payoutsReady);
  const missing = useMe((m) => m.payoutsMissing);
  const more = again && missing.length > 0;
  const [busy, setBusy] = useState(false);
  /** Stripe's sign-up, a new one for every try, so nothing of one that failed is left. */
  const [signUp, setSignUp] = useState<{ n: number; session: PayoutSession; open: boolean }>();
  /** What comes once the sheet, or Stripe's sign-up, has left the screen. */
  const next = useRef<() => void>(undefined);
  /** Its page loads whether or not iOS shows the window: it's there once both are true. */
  const seen = useRef({ up: false, begun: false });
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(late.current), []);
  const gone = () => {
    const then = next.current;
    next.current = undefined;
    then?.();
  };

  const say = (ready: boolean) => {
    if (ready) {
      const left = useMe.getState().payoutsMissing.length > 0;
      if (!left) toast(more ? 'Stripe has what it needs' : 'Payouts are set up');
    }
    done(ready ? '' : 'Not finished yet. You can carry on where you left off.');
  };
  const failed = (e: unknown) => {
    logEvent('error', 'payouts', `set up failed: ${errorText(e)}`);
    done('Couldn’t reach Stripe. Try again.');
  };
  /** Stripe's own page, in a browser sheet. */
  const page = () => setUpPayouts().then(say, failed);

  /** Closes Stripe's sign-up, then goes on; at once if it never came up. Only the first way it ends counts. */
  const end = (then: () => void) => {
    if (next.current) return;
    clearTimeout(late.current);
    next.current = () => {
      setSignUp(undefined);
      then();
    };
    if (seen.current.up && Platform.OS === 'ios') setSignUp((s) => s && { ...s, open: false });
    else gone();
  };
  const instead = (why: string, detail?: Record<string, unknown>) => {
    logEvent('error', 'payouts', why, detail);
    end(() => void page());
  };
  const watch = (ms: number) => {
    clearTimeout(late.current);
    late.current = setTimeout(() => {
      next.current = undefined;
      instead('sign-up never came up', { ...seen.current });
    }, ms);
  };
  const begin = async () => {
    setBusy(true);
    const found = await payoutSession().catch((e: unknown) => {
      logEvent('error', 'payouts', `no session: ${errorText(e)}`);
      return null;
    });
    // Pulled away meanwhile: they've changed their mind.
    if (usePayoutsFlow.getState().open) {
      if (found) {
        seen.current = { up: false, begun: false };
        next.current = () => setSignUp((s) => ({ n: (s?.n ?? 0) + 1, session: found, open: true }));
        watch(PATIENCE);
        close();
      } else {
        await page();
        close();
      }
    }
    setBusy(false);
  };
  const left = async () => {
    try {
      let ready = false;
      // Already set up: until Stripe has the rest.
      const over = () => ready && !(more && useMe.getState().payoutsMissing.length);
      for (let look = 0; look < LOOKS && !over(); look++) {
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
      <Sheet open={open} onClose={close} onGone={gone} label="Set up payouts">
        <View className="gap-4 pt-1">
          <View className="gap-1 px-5">
            <Text variant="heading">{more ? 'Stripe needs more' : 'Set up payouts'}</Text>
            <Text tone="muted">
              {more
                ? 'To keep paying you, it asks for:'
                : 'It takes a few minutes. Have these ready:'}
            </Text>
          </View>
          <View>
            {(more ? missing.map(line) : NEEDS).map((need) => (
              <View key={need}>
                <Divider on="surface" strength="subtle" />
                <Text className="px-5 py-3">{need}</Text>
              </View>
            ))}
            <Divider on="surface" strength="subtle" />
          </View>
          <Text variant="caption" tone="subtle" className="px-5">
            Stripe keeps these details, not Salt.
          </Text>
          <View className="px-5">
            <Button label="Continue" size="lg" loading={busy} onPress={() => void begin()} />
          </View>
        </View>
      </Sheet>
      {signUp ? (
        <StripeSignUp
          key={signUp.n}
          session={signUp.session}
          open={signUp.open}
          onUp={() => {
            seen.current.up = true;
            if (seen.current.begun) clearTimeout(late.current);
            else watch(LONGER);
          }}
          onBegun={() => {
            seen.current.begun = true;
            if (seen.current.up) clearTimeout(late.current);
          }}
          onGone={gone}
          onExit={() => end(() => void left())}
          onFail={(why) => instead(`sign-up didn’t load: ${why}`)}
        />
      ) : null}
    </>
  );
}
