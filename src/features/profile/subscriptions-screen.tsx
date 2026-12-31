import { View } from 'react-native';

import { useMe } from '@/data';
import { Divider, Text } from '@/ui';

import { Page } from '@/lib/page';
import { SubscriptionRow } from './subscription-row';

/** /subscriptions: the creators you pay for, each with Manage. */
export function SubscriptionsScreen() {
  const subscriptions = useMe((m) => m.subscriptions);
  return (
    <Page>
      {subscriptions.length === 0 ? (
        <Text tone="muted" className="px-5 pt-6">
          {"You don't subscribe to anyone yet. Subscribe to a creator to cook their full recipes."}
        </Text>
      ) : (
        <View className="px-5 pt-2">
          {subscriptions.map((id, i) => (
            <View key={id}>
              {i > 0 ? <Divider strength="subtle" /> : null}
              <SubscriptionRow creatorId={id} />
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}
