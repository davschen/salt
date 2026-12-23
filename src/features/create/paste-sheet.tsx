import { useRef, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Button, Sheet, Text } from '@/ui';

import { pasteRecipe } from './paste';

/** What the server reads at most (`MAX_RECIPE`). */
const MOST = 10_000;

/** Paste or write the recipe, and Salt uses it in place of its guesses. */
export function PasteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const stop = useRef<AbortController | null>(null);
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;

  const close = () => {
    stop.current?.abort();
    setBusy(false);
    onClose();
  };
  const use = async () => {
    Keyboard.dismiss();
    const mine = new AbortController();
    stop.current = mine;
    setBusy(true);
    setWhy('');
    const trouble = await pasteRecipe(text, mine.signal);
    if (mine.signal.aborted) return;
    setBusy(false);
    setWhy(trouble);
    if (trouble) return;
    setText('');
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} label="Paste my recipe">
      <View className="gap-3 px-5 pt-1">
        <Text variant="subheading">Paste my recipe</Text>
        <TextInput
          multiline
          value={text}
          onChangeText={(t) => {
            setText(t);
            setWhy('');
          }}
          maxLength={MOST}
          accessibilityLabel="Your recipe"
          placeholder="Rough notes or your Instagram caption work too."
          placeholderTextColor={subtle}
          textAlignVertical="top"
          className="h-60 font-body text-body text-text"
        />
        {why ? (
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {why}
          </Text>
        ) : null}
        <Button
          size="lg"
          label="Use this recipe"
          loading={busy}
          disabled={!text.trim()}
          onPressDisabled={() => setWhy('Paste or write something first')}
          onPress={() => void use()}
        />
      </View>
    </Sheet>
  );
}
