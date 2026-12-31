import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { errorText, logEvent, payoutSession, useMe, type PayoutSession } from '@/data';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { Button, Divider, Sheet, Text, toast } from '@/ui';

import { Checking } from './checking';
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
/** Stripe can take a few seconds to say yes after the last step: a look every second, for ten. */
const EVERY = 1000;
const ENOUGH = 10_000;

type End = 'ready' | 'wants' | 'slow' | 'failed';
/** What the screen under it says then. */
const SAYS: Record<End, string> = {
  ready: '',
  wants: 'Not finished yet. You can carry on where you left off.',
  slow: 'Stripe is still checking your details. Look again in a few minutes.',
  failed: 'Couldn’t reach Stripe. Try again.',
};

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
  /** They're done with Stripe, and we don't know yet how it went. */
  const [checking, setChecking] = useState(false);
  /** Stripe's sign-up, a new one for every try, so nothing of one that failed is left. */
  const [signUp, setSignUp] = useState<{ n: number; session: PayoutSession; open: boolean }>();
  /** What comes once the sheet, or Stripe's sign-up, has left the screen. */
  const next = useRef<() => void>(undefined);
  const inWindow = useRef(false);
  /** Its page loads whether or not iOS shows the window: it's there once both are true. */
  const seen = useRef({ up: false, begun: false });
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(late.current), []);
  const gone = () => {
    const then = next.current;
    next.current = undefined;
    then?.();
  };

  /**
   * Asks until it's settled: they work, Stripe still wants something, or it's taking too long. What it still wants
   * counts at once when they closed it themselves; after its own last step it can lag, and counts the second time.
   */
  const settle = async (closed: boolean): Promise<End> => {
    const began = Date.now();
    for (let named = 0; ;) {
      const ready = await checkPayouts();
      const wants = useMe.getState().payoutsMissing.length > 0;
      if (ready && !(more && wants)) return 'ready';
      if (wants && (closed || named++)) return 'wants';
      if (Date.now() - began >= ENOUGH) return 'slow';
      await wait(EVERY);
    }
  };
  const say = (how: End) => {
    if (how === 'ready' && !useMe.getState().payoutsMissing.length)
      toast(more ? 'Stripe has what it needs' : 'Payouts are set up');
    done(SAYS[how]);
  };
  const finish = async (closed: boolean) => {
    const how = await settle(closed).catch((e: unknown): End => {
      logEvent('error', 'payouts', `set up failed: ${errorText(e)}`);
      return 'failed';
    });
    const going = next.current;
    // They closed the window meanwhile, and it's still leaving.
    if (going)
      next.current = () => {
        going();
        say(how);
      };
    else if (inWindow.current) end(() => say(how));
    else say(how);
  };
  /** Stripe's own page, in a browser over our sheet, which waits for the answer once they're back. */
  const page = async () => {
    let how: End = 'failed';
    try {
      await setUpPayouts();
      setChecking(true);
      how = await settle(false);
    } catch (e) {
      logEvent('error', 'payouts', `set up failed: ${errorText(e)}`);
    }
    next.current = () => {
      setChecking(false);
      setBusy(false);
      say(how);
    };
    if (usePayoutsFlow.getState().open) close();
    else gone();
  };

  /** Closes Stripe's sign-up, then goes on; at once if it never came up. Only the first way it ends counts. */
  const end = (then: () => void) => {
    if (next.current) return;
    clearTimeout(late.current);
    next.current = () => {
      inWindow.current = false;
      setChecking(false);
      setSignUp(undefined);
      then();
    };
    if (seen.current.up && Platform.OS === 'ios') setSignUp((s) => s && { ...s, open: false });
    else gone();
  };
  const instead = (why: string, detail?: Record<string, unknown>) => {
    logEvent('error', 'payouts', why, detail);
    end(() => {
      usePayoutsFlow.setState({ open: true });
      setBusy(true);
      void page();
    });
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
        inWindow.current = true;
        next.current = () => setSignUp((s) => ({ n: (s?.n ?? 0) + 1, session: found, open: true }));
        watch(PATIENCE);
        close();
      } else return page();
    }
    setBusy(false);
  };
  /** Stripe's page ended, or they closed it. The window waits for the answer; a ✕ while it does closes it at once. */
  const over = (closed: boolean) => {
    if (checking) {
      if (closed) end(() => {});
      return;
    }
    clearTimeout(late.current);
    setChecking(true);
    void finish(closed);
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
          {checking && !signUp ? <Checking on="surface" /> : null}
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
          checking={checking}
          onExit={() => over(false)}
          onClose={() => over(true)}
          onFail={(why) => checking || instead(`sign-up didn’t load: ${why}`)}
        />
      ) : null}
    </>
  );
}
