import { useState } from 'react';
import { View } from 'react-native';

import { useCreator, useMe } from '@/data';
import { Button, Text } from '@/ui';

import { CREATOR_SHARE, earningsThisMonth } from './earnings';
import { SubPage } from './sub-page';

/** /earnings: what you earn from subscribers, and Stripe payouts. */
export function EarningsScreen() {
  const myId = useMe((m) => m.id);
  const payoutsReady = useMe((m) => m.payoutsReady);
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const { data: mine } = useCreator(myId);
  const [busy, setBusy] = useState(false);

  return (
    <SubPage title="Earnings">
      <View className="gap-5 px-5 pt-5">
        <View className="flex-row">
          <View className="flex-1 gap-1">
            <Text variant="stat">{mine?.subscribers ?? 0}</Text>
            <Text variant="caption" tone="subtle">
              Subscribers
            </Text>
          </View>
          <View className="flex-1 gap-1 border-l border-background-subtle pl-4">
            <Text variant="stat">{`$${earningsThisMonth(mine).toFixed(2)}`}</Text>
            <Text variant="caption" tone="subtle">
              This month
            </Text>
          </View>
        </View>
        <Text tone="muted">
          {`You keep ${CREATOR_SHARE * 100}% of what subscribers pay, minus card fees. Stripe pays you out to your bank.`}
        </Text>
        {payoutsReady ? (
          <Text variant="label" tone="muted">
            Payouts are set up.
          </Text>
        ) : (
          <Button
            label="Set up payouts"
            size="lg"
            loading={busy}
            onPress={() => {
              setBusy(true);
              void setUpPayouts()
                .catch(() => undefined)
                .finally(() => setBusy(false));
            }}
          />
        )}
      </View>
    </SubPage>
  );
}
