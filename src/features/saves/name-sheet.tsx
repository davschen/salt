import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Button, Divider, Sheet, Text } from '@/ui';

/**
 * Naming a collection, new or existing: a heading, the name field between two dividers, and
 * one button. `onSave` rejects to say it didn't work (`failure` is shown).
 */
export function NameSheet({
  open,
  onClose,
  title,
  action,
  initial = '',
  failure,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  /** The heading, and the sheet's label for screen readers. */
  title: string;
  /** The button: "Create collection", "Save name". */
  action: string;
  initial?: string;
  /** Shown when saving fails. */
  failure: string;
  onSave: (name: string) => Promise<void>;
}) {
  const placeholder = useCSSVariable('--color-text-subtle') as string;
  const [name, setName] = useState(initial);
  // Opening again starts from the current name (state adjusted during render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setName(initial);
  }
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await onSave(name.trim());
      setName('');
      onClose();
    } catch {
      setWhy(failure);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <View className="gap-3 px-5 pt-1">
        <Text variant="heading">{title}</Text>
        <View>
          <Divider />
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setWhy('');
            }}
            placeholder="Weeknight dinners"
            placeholderTextColor={placeholder}
            maxLength={40}
            autoFocus
            accessibilityLabel="Collection name"
            onSubmitEditing={() => name.trim() && void save()}
            className="py-3 font-body text-body text-text"
          />
          <Divider />
        </View>
        {why ? (
          <Text variant="label" tone="muted">
            {why}
          </Text>
        ) : null}
        <Button
          size="lg"
          label={action}
          disabled={!name.trim()}
          loading={busy}
          onPressDisabled={() => setWhy('Name the collection first')}
          onPress={() => void save()}
        />
      </View>
    </Sheet>
  );
}
