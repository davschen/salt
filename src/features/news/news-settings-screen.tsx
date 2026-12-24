import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, logEvent, useMe, type NewsKind } from '@/data';
import { Divider, Text, toast, Toggle } from '@/ui';

const GROUPS: { title: string; kinds: [NewsKind, string][] }[] = [
  {
    title: 'From others',
    kinds: [
      ['recipe', 'New recipes from people you follow'],
      ['reply', 'Replies to your comments'],
    ],
  },
  {
    title: 'Your recipes',
    kinds: [
      ['comment', 'Comments'],
      ['subscriber', 'New subscribers'],
      ['payout', 'Payouts'],
    ],
  },
];

/** /notification-settings: which kinds of news you get. Everything is on until you turn it off. */
export function NewsSettingsScreen() {
  const insets = useSafeAreaInsets();
  const newsOff = useMe((m) => m.newsOff);
  const setNews = useMe((m) => m.setNews);
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Divider />
      {GROUPS.map(({ title, kinds }) => (
        <View key={title} className="pt-5.5">
          <Text variant="label" tone="muted" className="px-5 pb-1">
            {title}
          </Text>
          {kinds.map(([kind, label], i) => (
            <View key={kind}>
              {i ? <View className="mx-5 h-px bg-background-subtle" /> : null}
              <View className="min-h-14 flex-row items-center gap-3.5 px-5">
                <Text className="flex-1">{label}</Text>
                <Toggle
                  label={label}
                  value={!newsOff.includes(kind)}
                  onChange={(on) =>
                    void setNews(kind, on).catch((e: unknown) => {
                      logEvent('error', 'news', errorText(e));
                      toast('That didn’t work. Check your connection and try again');
                    })
                  }
                />
              </View>
            </View>
          ))}
        </View>
      ))}
      <Text variant="caption" tone="subtle" className="px-5 pt-4">
        To mute one person, use ⋯ on their page.
      </Text>
    </ScrollView>
  );
}
