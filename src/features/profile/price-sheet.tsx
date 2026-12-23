import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { useMe } from '@/data';
import { MAX_PRICE, MIN_PRICE, parsePrice } from '@/lib/pricing';
import { Button, Divider, Sheet, Text } from '@/ui';

/** Monthly price: whole dollars from $1 to $100. */
export function PriceSheet({
  open,
  onClose,
  price,
}: {
  open: boolean;
  onClose: () => void;
  price: number;
}) {
  return (
    <Sheet open={open} onClose={onClose} label="Monthly price">
      {open ? <Form price={price} onDone={onClose} /> : null}
    </Sheet>
  );
}

function Form({ price, onDone }: { price: number; onDone: () => void }) {
  const setSettings = useMe((m) => m.setSettings);
  const [text, setText] = useState(String(price));
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const next = parsePrice(text);

  const save = async () => {
    if (next === null) return;
    setBusy(true);
    try {
      await setSettings({ price: next });
      onDone();
    } catch {
      setWhy("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-3 pt-1">
      <View className="gap-1 px-5">
        <Text variant="heading">Monthly price</Text>
        <Text tone="muted">{`Whole dollars, from $${MIN_PRICE} to $${MAX_PRICE}.`}</Text>
      </View>
      <View>
        <Divider />
        <View className="flex-row items-center gap-1 px-5 py-3">
          <Text variant="stat" tone="muted">
            $
          </Text>
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v.replace(/[^\d]/g, '').slice(0, 3));
              setWhy('');
            }}
            keyboardType="number-pad"
            autoFocus
            accessibilityLabel="Monthly price in dollars"
            className="min-w-0 flex-1 py-1 font-body text-stat text-text"
          />
          <Text tone="subtle" className="shrink-0">
            a month
          </Text>
        </View>
        <Divider />
      </View>
      {why ? (
        <Text variant="label" tone="muted" className="px-5">
          {why}
        </Text>
      ) : null}
      <View className="px-5 pt-2">
        <Button
          label="Save"
          size="lg"
          disabled={next === null}
          loading={busy}
          onPressDisabled={() => setWhy(`Enter a price from $${MIN_PRICE} to $${MAX_PRICE}.`)}
          onPress={() => void save()}
        />
      </View>
    </View>
  );
}
