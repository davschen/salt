import { useState } from 'react';
import { View } from 'react-native';

import { useMe } from '@/data';
import { Button, Sheet, Text } from '@/ui';

/** Setting up payouts with Stripe, which a paid recipe needs. */
export function PayoutsSheet({
  open,
  onClose,
  onTrouble,
}: {
  open: boolean;
  onClose: () => void;
  /** What's wrong once it's over, or '' when payouts are ready. */
  onTrouble: (why: string) => void;
}) {
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} label="Set up payouts">
      <View className="gap-3 px-5 pt-1">
        <Text variant="subheading">Set up payouts</Text>
        <Text tone="muted">
          {
            "Subscribers pay through Stripe, and Stripe pays you. Add your details on Stripe's page, then you'll come back here."
          }
        </Text>
        <Button
          label="Continue to Stripe"
          loading={busy}
          onPress={() => {
            setBusy(true);
            void setUpPayouts()
              .finally(() => setBusy(false))
              .then(
                (ready) => {
                  onClose();
                  onTrouble(ready ? '' : 'Payouts are not finished yet');
                },
                () => onTrouble("Couldn't reach Stripe. Try again."),
              );
          }}
        />
      </View>
    </Sheet>
  );
}
