import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Button, Divider, Sheet, Text } from '@/ui';

/**
 * Naming a collection, new or existing: a heading, the name field between two dividers, and
 * one button. `onSave` rejects to say it didn't work (`failure` is shown).
 */
/** Naming a collection, new or existing, in a sheet of its own (see `NameForm`). */
export function NameSheet({
  open,
  onClose,
  ...form
}: {
  open: boolean;
  onClose: () => void;
} & Omit<NameFormProps, 'onDone' | 'onCancel'>) {
  // A fresh form each time it opens, starting from the current name (it stays drawn while the
  // sheet slides away).
  const [round, setRound] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setRound((n) => n + 1);
  }
  return (
    <Sheet open={open} onClose={onClose} label={form.title}>
      <NameForm key={round} {...form} onDone={onClose} />
    </Sheet>
  );
}

type NameFormProps = {
  /** The heading, and the sheet's label for screen readers. */
  title: string;
  /** The button: "Create collection", "Save name". */
  action: string;
  initial?: string;
  /** Shown when saving fails. */
  failure: string;
  onSave: (name: string) => Promise<void>;
  /** After saving. */
  onDone: () => void;
  /** Shows a Cancel button beside the action (inside another drawer, to go back). */
  onCancel?: () => void;
};

/**
 * The name field: a heading, the field between two dividers, then the action (and Cancel when
 * it's a step inside another drawer). `onSave` rejects to say it didn't work.
 */
export function NameForm({
  title,
  action,
  initial = '',
  failure,
  onSave,
  onDone,
  onCancel,
}: NameFormProps) {
  const placeholder = useCSSVariable('--color-text-subtle') as string;
  const [name, setName] = useState(initial);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await onSave(name.trim());
      onDone();
    } catch {
      setWhy(failure);
    } finally {
      setBusy(false);
    }
  };
  return (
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
      <View className="flex-row gap-2">
        {onCancel ? (
          <Button size="lg" variant="secondary" label="Cancel" onPress={onCancel} />
        ) : null}
        <Button
          size="lg"
          label={action}
          className="flex-1"
          disabled={!name.trim()}
          loading={busy}
          onPressDisabled={() => setWhy('Name the collection first')}
          onPress={() => void save()}
        />
      </View>
    </View>
  );
}
