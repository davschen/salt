import * as FileSystem from 'expo-file-system/legacy';
import { Fragment, useState } from 'react';
import { Platform, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, getSubscribersCsv, logEvent, useSubscribers, type Subscriber } from '@/data';
import { Button, Divider, SkeletonGrid, Text } from '@/ui';

import { RowDivider } from './settings-row';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-14T09:00:00Z" → "since Dec 2026". */
const since = (iso: string) => {
  const d = new Date(iso);
  return `since ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/**
 * /subscribers: your subscribers, so you own your list: the count, then each person's name,
 * email, plan and start, and a pinned Export as CSV that opens the share sheet.
 */
export function SubscribersScreen() {
  const insets = useSafeAreaInsets();
  const { data: list, isLoading } = useSubscribers();
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const people = list ?? [];

  const exportCsv = async () => {
    setBusy(true);
    setWhy('');
    try {
      const csv = await getSubscribersCsv();
      if (Platform.OS === 'ios') {
        // A real file, so Mail, Files and Numbers take it as a spreadsheet.
        const uri = `${FileSystem.cacheDirectory}salt-subscribers.csv`;
        await FileSystem.writeAsStringAsync(uri, csv);
        await Share.share({ url: uri, title: 'Your subscribers' });
      } else {
        await Share.share({ message: csv, title: 'Your subscribers' });
      }
    } catch (e) {
      logEvent('error', 'subscribers', `export failed: ${errorText(e)}`);
      setWhy("Couldn't export. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View className="gap-1 px-5 pt-5 pb-4">
          <Text variant="stat">{isLoading ? '–' : people.length}</Text>
          <Text variant="caption" tone="subtle">
            {people.length === 1 ? 'Subscriber' : 'Subscribers'}
          </Text>
        </View>
        <Divider />
        {isLoading ? (
          <View className="pt-4">
            <SkeletonGrid count={2} />
          </View>
        ) : people.length ? (
          people.map((p, i) => (
            <Fragment key={`${p.email}-${p.startedAt}`}>
              {i ? <RowDivider /> : null}
              <Row person={p} />
            </Fragment>
          ))
        ) : (
          <Text tone="muted" className="px-5 pt-5">
            Your subscribers will show up here.
          </Text>
        )}
      </ScrollView>
      {people.length ? (
        <View className="gap-2 px-5 pt-3" style={{ paddingBottom: insets.bottom + 16 }}>
          {why ? (
            <Text variant="label" tone="muted" className="text-center">
              {why}
            </Text>
          ) : null}
          <Button
            label="Export as CSV"
            variant="secondary"
            size="lg"
            loading={busy}
            onPress={() => void exportCsv()}
          />
        </View>
      ) : null}
    </View>
  );
}

/** One subscriber: name over email on the left, plan over start date on the right. */
function Row({ person }: { person: Subscriber }) {
  const plan = person.plan === 'year' ? 'Yearly' : 'Monthly';
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${person.name}, ${person.email}, ${plan}, ${since(person.startedAt)}`}
      className="min-h-16 flex-row items-center gap-3 px-5 py-3">
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1}>{person.name || person.email}</Text>
        <Text variant="caption" tone="subtle" numberOfLines={1}>
          {person.email}
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text variant="label" tone="muted">
          {plan}
        </Text>
        <Text variant="caption" tone="subtle">
          {since(person.startedAt)}
        </Text>
      </View>
    </View>
  );
}
