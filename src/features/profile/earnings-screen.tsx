import { CalendarRange, CircleDollarSign, Gift } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useCreator, useMe } from '@/data';
import { TRIALS, YEAR_IN_MONTHS } from '@/lib/pricing';
import { Button, Segmented, Text } from '@/ui';

import { CREATOR_SHARE, earningsThisMonth } from './earnings';
import { PriceSheet } from './price-sheet';
import { RowDivider, Section, SettingsRow } from './settings-row';
import { SubPage } from './sub-page';

const TRIAL_OPTIONS = TRIALS.map((d) => ({
  value: String(d),
  label: d ? `${d} days` : 'None',
}));

/** /earnings: what you earn from subscribers, your price and free trial, and Stripe payouts. */
export function EarningsScreen() {
  const myId = useMe((m) => m.id);
  const payoutsReady = useMe((m) => m.payoutsReady);
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const { data: mine } = useCreator(myId);
  const setPricing = useMe((m) => m.setPricing);
  const [busy, setBusy] = useState(false);
  const [pricing, setPricingOpen] = useState(false);
  const price = mine?.price ?? 5;
  const trial = String(mine?.trialDays ?? 0);

  return (
    <SubPage>
      <View className="px-5 pt-5">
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
      </View>

      <Section title="Price">
        <SettingsRow
          icon={CircleDollarSign}
          label="Monthly price"
          value={`$${price}`}
          onPress={() => setPricingOpen(true)}
        />
        <RowDivider />
        <SettingsRow
          icon={CalendarRange}
          label="Yearly price"
          value={`$${price * YEAR_IN_MONTHS}`}
          trailing={null}
        />
        <RowDivider />
        <SettingsRow
          icon={Gift}
          label="Free trial"
          trailing={
            <Segmented
              look="menu"
              label="Free trial"
              options={TRIAL_OPTIONS}
              value={trial}
              onChange={(v) => void setPricing({ trialDays: Number(v) }).catch(() => undefined)}
            />
          }
        />
      </Section>
      <Text variant="caption" tone="subtle" className="px-5 pt-1">
        New prices apply to new subscribers. Current subscribers keep their price.
      </Text>

      <View className="gap-5 px-5 pt-7">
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
      <PriceSheet open={pricing} onClose={() => setPricingOpen(false)} price={price} />
    </SubPage>
  );
}
