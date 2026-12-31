import { useFocusEffect, useRouter } from 'expo-router';
import { CircleDollarSign, Gift, Import, Landmark, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { dateOf, today, useCreator, useCreatorRecipes, useGrowth, useMe } from '@/data';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { foundingUntil, STANDARD_FEE, TRIALS } from '@/lib/pricing';
import { Button, Segmented, Text, Thumb } from '@/ui';

import { creatorShare, earningsThisMonth } from './earnings';
import { PriceSheet } from './price-sheet';
import { RowDivider, Section, SettingsRow } from './settings-row';
import { usePull } from '@/lib/pull';
import { Page } from '@/lib/page';

const TRIAL_OPTIONS = TRIALS.map((d) => ({
  value: String(d),
  label: d ? `${d} days` : 'None',
}));

/** /earnings: what you earn from subscribers, your price and free trial, and Stripe payouts. */
export function EarningsScreen() {
  const myId = useMe((m) => m.id);
  const payoutsReady = useMe((m) => m.payoutsReady);
  const missing = useMe((m) => m.payoutsMissing);
  const nextPayout = useMe((m) => m.nextPayout);
  const checkPayouts = useMe((m) => m.checkPayouts);
  const router = useRouter();
  // Stripe may have asked for something since, or be done checking.
  useFocusEffect(
    useCallback(() => {
      void checkPayouts().catch(() => undefined);
    }, [checkPayouts]),
  );
  const { data: mine } = useCreator(myId);
  const { data: recipes = [] } = useCreatorRecipes(myId);
  const { data: growth } = useGrowth();
  const pull = usePull([['creator', myId], ['posted', myId], ['growth']]);
  const elsewhere = growth
    ? growth.joined - growth.recipes.reduce((all, r) => all + r.joined, 0)
    : 0;
  const setSettings = useMe((m) => m.setSettings);
  const [trouble, setTrouble] = useState('');
  const [pricing, setSettingsOpen] = useState(false);
  const price = mine?.price ?? 7;
  const trial = String(mine?.trialDays ?? 0);
  const founding = foundingUntil(mine, today());
  const paid =
    payoutsReady && nextPayout
      ? `Your next payout is on ${dateOf(nextPayout).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`
      : 'Stripe pays you out to your bank once a month.';

  return (
    <Page refreshControl={pull}>
      <View className="px-5 pt-5">
        <View className="flex-row">
          <View className="flex-1 gap-1">
            <Text variant="stat">{mine?.subscribers ?? 0}</Text>
            <Text variant="caption" tone="subtle">
              Subscribers
            </Text>
          </View>
          <View className="flex-1 gap-1 border-l border-background-subtle pl-4">
            <Text variant="stat">
              {growth ? `$${earningsThisMonth(mine, growth).toFixed(2)}` : '–'}
            </Text>
            <Text variant="caption" tone="subtle">
              This month
            </Text>
          </View>
          <View className="flex-1 gap-1 border-l border-background-subtle pl-4">
            <Text variant="stat">{growth ? growth.cancelled : '–'}</Text>
            <Text variant="caption" tone="subtle">
              Cancelled
            </Text>
          </View>
        </View>
      </View>

      {recipes.length || payoutsReady ? (
        <Section title="Subscribers">
          {recipes.length ? (
            <SettingsRow
              icon={Users}
              label="Your subscribers"
              value={String(mine?.subscribers ?? 0)}
              onPress={() => router.push('/subscribers')}
            />
          ) : null}
          {recipes.length && payoutsReady ? <RowDivider /> : null}
          {payoutsReady ? (
            <SettingsRow
              icon={Import}
              label="Import paying fans"
              onPress={() => router.push('/import')}
            />
          ) : null}
        </Section>
      ) : null}

      {growth?.recipes.length ? (
        <Section title="New subscribers this month">
          {growth.recipes.map((r, i) => (
            <View key={r.id}>
              {i ? <RowDivider /> : null}
              <View
                accessible
                accessibilityRole="text"
                accessibilityLabel={`${r.title}, ${r.joined} new`}
                className="flex-row items-center gap-3 px-5 py-2.5">
                <View className="h-12.5 w-10 overflow-hidden rounded-sm bg-secondary">
                  <Thumb poster={r.poster} cacheKey={`poster-${r.id}`} iconSize={16} />
                </View>
                <Text className="flex-1" numberOfLines={2}>
                  {r.title}
                </Text>
                <Text variant="body-strong" className="tabular-nums">
                  {`+${r.joined}`}
                </Text>
              </View>
            </View>
          ))}
          {elsewhere > 0 ? (
            <Text variant="caption" tone="subtle" className="px-5 pt-2">
              {`${elsewhere} more came from your page.`}
            </Text>
          ) : null}
        </Section>
      ) : null}

      {growth?.back?.length ? (
        <Section title="Money back this month">
          {growth.back.map(({ at, cents, disputed }, i) => {
            const why = disputed ? 'Taken back by a subscriber’s bank' : 'Refunded to a subscriber';
            const much = `−$${(cents / 100).toFixed(2)}`;
            return (
              <View key={`${at}-${i}`}>
                {i ? <RowDivider /> : null}
                <View
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={`${why}, ${much}`}
                  className="min-h-14 flex-row items-center gap-3 px-5 py-2.5">
                  <Text className="flex-1">{why}</Text>
                  <Text variant="body-strong" className="tabular-nums">
                    {much}
                  </Text>
                </View>
              </View>
            );
          })}
        </Section>
      ) : null}

      <Section title="Price">
        <SettingsRow
          icon={CircleDollarSign}
          label="Price"
          value={`$${price} a month`}
          onPress={() => setSettingsOpen(true)}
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
              onChange={(v) => void setSettings({ trialDays: Number(v) }).catch(() => undefined)}
            />
          }
        />
      </Section>
      <Text variant="caption" tone="subtle" className="px-5 pt-1">
        New prices apply to new subscribers. Current subscribers keep their price.
      </Text>

      {payoutsReady ? (
        <Section title="Payouts">
          <SettingsRow
            icon={Landmark}
            label="Payouts and bank account"
            onPress={() => router.push('/payouts')}
          />
        </Section>
      ) : null}
      <View className={`gap-5 px-5 ${payoutsReady ? 'pt-1' : 'pt-7'}`}>
        <Text variant={payoutsReady ? 'caption' : 'body'} tone={payoutsReady ? 'subtle' : 'muted'}>
          {founding
            ? `Founding creator: you keep 100% until ${longDate(founding)}, then ${100 - STANDARD_FEE}%, minus card fees. ${paid}`
            : `You keep ${Math.round(creatorShare(mine) * 100)}% of what subscribers pay, minus card fees. ${paid}`}
        </Text>
        {payoutsReady && !missing.length ? null : (
          <View className="gap-2.5">
            {payoutsReady ? (
              <Text>{`Stripe needs ${listed(missing)} to keep paying you.`}</Text>
            ) : null}
            <Button
              label={payoutsReady ? 'Finish payouts' : 'Set up payouts'}
              size="lg"
              onPress={() => {
                setTrouble('');
                usePayoutsFlow.getState().start(setTrouble);
              }}
            />
            {trouble ? (
              <Text variant="caption" tone="muted" className="text-center" role="alert">
                {trouble}
              </Text>
            ) : null}
          </View>
        )}
      </View>
      <PriceSheet open={pricing} onClose={() => setSettingsOpen(false)} price={price} />
    </Page>
  );
}

/** "a bank account and your SSN". */
const listed = (all: string[]) =>
  all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0];

/** "2027-12-31" → "Dec 31, 2027". */
const longDate = (day: string) =>
  dateOf(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
