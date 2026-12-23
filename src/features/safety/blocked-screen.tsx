import { Fragment, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, logEvent, useMe } from '@/data';
import { Avatar, Button, Divider, Text, toast } from '@/ui';

/** /blocked: people you've blocked, to bring them back. */
export function BlockedScreen() {
  const insets = useSafeAreaInsets();
  const blocked = useMe((m) => m.blocked);
  const unblock = useMe((m) => m.unblock);
  const [busy, setBusy] = useState('');
  const bring = async (id: string, name: string) => {
    setBusy(id);
    try {
      await unblock(id);
      toast(`${name} unblocked`);
    } catch (e) {
      logEvent('error', 'safety', `unblock failed: ${errorText(e)}`);
      toast('That didn’t work. Check your connection and try again');
    } finally {
      setBusy('');
    }
  };
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Divider />
      {blocked.length ? (
        blocked.map(({ id, name }, i) => (
          <Fragment key={id}>
            {i ? <Divider strength="subtle" /> : null}
            <View className="min-h-16 flex-row items-center gap-3 px-5 py-3">
              <Avatar name={name} size="sm" />
              <Text numberOfLines={1} className="flex-1">
                {name}
              </Text>
              <Button
                size="sm"
                variant="secondary"
                label="Unblock"
                accessibilityLabel={`Unblock ${name}`}
                loading={busy === id}
                onPress={() => void bring(id, name)}
              />
            </View>
          </Fragment>
        ))
      ) : (
        <Text tone="muted" className="px-5 pt-5">
          You haven’t blocked anyone.
        </Text>
      )}
    </ScrollView>
  );
}
