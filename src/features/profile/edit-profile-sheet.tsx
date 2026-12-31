import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { useMe } from '@/data';
import { useMyPage } from '@/lib/link';
import { LinkRow } from '@/lib/link-row';
import { Button, Divider, Sheet, Text } from '@/ui';

/** Edit profile: your name and a short bio, as everyone sees them. */
export function EditProfileSheet({
  open,
  onClose,
  bio: currentBio,
}: {
  open: boolean;
  onClose: () => void;
  bio: string;
}) {
  return (
    <Sheet open={open} onClose={onClose} label="Edit profile">
      {open ? <Form bio={currentBio} onDone={onClose} /> : null}
    </Sheet>
  );
}

function Form({ bio: currentBio, onDone }: { bio: string; onDone: () => void }) {
  const page = useMyPage();
  const currentName = useMe((m) => m.name);
  const updateProfile = useMe((m) => m.updateProfile);
  const [name, setName] = useState(currentName);
  const [bio, setBio] = useState(currentBio);
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;

  const save = async () => {
    setBusy(true);
    try {
      await updateProfile(name, bio);
      onDone();
    } catch {
      setWhy("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-3 pt-1">
      <Text variant="heading" className="px-5">
        Edit profile
      </Text>
      <View>
        <Divider />
        <View className="gap-1 px-5 pt-3 pb-1">
          <Text variant="label" tone="muted">
            Name
          </Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setWhy('');
            }}
            maxLength={60}
            autoComplete="name"
            accessibilityLabel="Name"
            className="-mt-2 min-h-11 font-body text-field text-text"
          />
        </View>
        <Divider rows />
        <View className="gap-1 px-5 py-3">
          <Text variant="label" tone="muted">
            Bio
          </Text>
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder="What you cook, in a line or two"
            placeholderTextColor={placeholder}
            maxLength={300}
            multiline
            accessibilityLabel="Bio"
            className="min-h-16 py-1 font-body text-body text-text"
          />
        </View>
        <Divider />
        {page ? (
          <>
            <LinkRow />
            <Divider />
          </>
        ) : null}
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
          disabled={!name.trim()}
          loading={busy}
          onPressDisabled={() => setWhy('Add your name first')}
          onPress={() => void save()}
        />
      </View>
    </View>
  );
}
