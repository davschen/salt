import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { useMe } from '@/data';
import { MAX_PRICE, MIN_PRICE, parsePrice } from '@/lib/pricing';
import { Button, Divider, Segmented, Sheet, Text } from '@/ui';

const PRICES = [5, 7, 10];
const CUSTOM = 'custom';
const OPTIONS = [
  ...PRICES.map((p) => ({ value: String(p), label: `$${p}` })),
  { value: CUSTOM, label: 'Custom' },
];

/** Monthly price: one of a few, or your own, in whole dollars from $1 to $100. */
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
  const [choice, setChoice] = useState(PRICES.includes(price) ? String(price) : CUSTOM);
  const [text, setText] = useState(PRICES.includes(price) ? '' : String(price));
  /** The keyboard comes when you pick Custom, not by opening on it. */
  const [picked, setPicked] = useState(false);
  const custom = choice === CUSTOM;
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const next = parsePrice(custom ? text : choice);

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
        <Text tone="muted">
          {custom
            ? `Whole dollars, from $${MIN_PRICE} to $${MAX_PRICE}.`
            : 'What a subscriber pays you each month.'}
        </Text>
      </View>
      <View className="px-5">
        <Segmented
          label="Monthly price"
          options={OPTIONS}
          value={choice}
          onChange={(v) => {
            setChoice(v);
            setPicked(true);
            setWhy('');
          }}
        />
      </View>
      {custom ? (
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
              autoFocus={picked}
              accessibilityLabel="Monthly price in dollars"
              className="-my-1 min-h-11 min-w-0 flex-1 font-body text-stat text-text"
            />
            <Text tone="subtle" className="shrink-0">
              a month
            </Text>
          </View>
          <Divider />
        </View>
      ) : null}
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
