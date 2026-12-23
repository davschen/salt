import * as Clipboard from 'expo-clipboard';
import { ClipboardPaste } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Button, haptic, Text } from '@/ui';

/** What the server reads at most (`MAX_RECIPE`). */
export const MOST = 10_000;
/** How much of a pasted recipe shows at first. */
const LINES = 5;

/** What's on the clipboard, if it's words. The phone asks you first. */
export const copied = async () =>
  (await Clipboard.getStringAsync().catch(() => '')).trim().slice(0, MOST);

/** Under the video: "Got the recipe written down?", or what you've pasted or are typing. */
export function AskRecipe({
  raw,
  onRaw,
  typing,
  onType,
}: {
  raw: string;
  onRaw: (raw: string) => void;
  typing: boolean;
  onType: () => void;
}) {
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const [all, setAll] = useState(false);
  if (typing)
    return (
      <View className="p-5">
        <TextInput
          multiline
          autoFocus
          value={raw}
          onChangeText={onRaw}
          maxLength={MOST}
          accessibilityLabel="Your recipe"
          placeholder="Type or paste your recipe. Rough notes are fine."
          placeholderTextColor={subtle}
          textAlignVertical="top"
          className="h-55 rounded-lg border border-surface-subtle bg-surface px-4 py-3.5 font-body text-body text-text"
        />
      </View>
    );
  if (raw) {
    const lines = raw.split('\n');
    return (
      <View className="gap-3.5 p-5">
        <Text variant="heading">Got it. Anything to fix?</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit your recipe"
          onPress={onType}
          className="rounded-lg border border-surface-subtle bg-surface px-4 py-3.5">
          <Text tone="muted">{all ? raw : lines.slice(0, LINES).join('\n')}</Text>
        </Pressable>
        {lines.length > LINES ? (
          <Button
            size="sm"
            variant="secondary"
            className="self-start"
            label={all ? 'Show less' : 'Show all'}
            onPress={() => setAll(!all)}
          />
        ) : null}
      </View>
    );
  }
  return (
    <View className="items-center gap-2 px-5 pt-6">
      <Text variant="heading" className="text-center">
        Got the recipe written down?
      </Text>
      <Text tone="muted" className="max-w-75 text-center">
        Paste it and your amounts will be exact. Notes or an Instagram caption work too.
      </Text>
    </View>
  );
}

/** The buttons that go with it. */
export function AskButtons({
  raw,
  onRaw,
  typing,
  onTyping,
  onContinue,
  onSkip,
  onTrouble,
}: {
  raw: string;
  onRaw: (raw: string) => void;
  typing: boolean;
  onTyping: (typing: boolean) => void;
  onContinue: () => void;
  onSkip: () => void;
  onTrouble: (why: string) => void;
}) {
  if (typing || raw)
    return (
      <View className="flex-row gap-2">
        <Button
          size="lg"
          variant="secondary"
          label={typing ? 'Back' : 'Clear'}
          onPress={() => (typing ? onTyping(false) : onRaw(''))}
        />
        <Button
          size="lg"
          className="flex-1"
          label="Continue"
          onPress={() => (raw.trim() ? onContinue() : onSkip())}
        />
      </View>
    );
  return (
    <View className="gap-2">
      <Button
        size="lg"
        icon={ClipboardPaste}
        label="Paste recipe"
        onPress={async () => {
          const text = await copied();
          if (text) {
            haptic('select');
            onRaw(text);
          } else onTrouble('Nothing to paste. Copy your recipe first, or type it.');
        }}
      />
      <View className="flex-row gap-2">
        <Button
          size="lg"
          variant="secondary"
          className="flex-1"
          label="Type it"
          onPress={() => onTyping(true)}
        />
        <Button size="lg" variant="secondary" className="flex-1" label="Skip" onPress={onSkip} />
      </View>
    </View>
  );
}
