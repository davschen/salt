import { ClipboardPaste } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, haptic, Sheet, Text, toast } from '@/ui';

import { copied } from './ask-recipe';
import { useDraft } from './draft-store';
import { Row } from './overview-parts';
import { readPasted, withAmounts, withSteps, type Pasted } from './paste';

/** After a Skip: your written recipe can still come, for exact amounts. */
export function PasteLater() {
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Pasted | null>(null);

  const keep = async (put: () => unknown, said: string) => {
    const d = useDraft.getState();
    const { steps, intro, leftover, title, titled, description, described, serves, served } = d;
    const { written, recipe, clip } = d;
    setFound(null);
    setBusy(true);
    const wrong = await put();
    setBusy(false);
    if (typeof wrong === 'string' && wrong) return toast(wrong);
    if (useDraft.getState().clip !== clip || useDraft.getState().auto === 'failed') return;
    haptic('success');
    toast(said, {
      label: 'Undo',
      onPress: () =>
        useDraft.setState({
          ...{
            steps,
            intro,
            leftover,
            title,
            titled,
            description,
            described,
            serves,
            served,
            written,
            recipe,
          },
          ...{ pasted: false, auto: 'done' },
        }),
    });
  };
  const amounts = (pasted: Pasted) => keep(() => withAmounts(pasted), 'Amounts match your recipe');

  const paste = async () => {
    const text = await copied();
    if (!text) return toast('Nothing to paste. Copy your recipe first.');
    setBusy(true);
    const pasted = await readPasted(text);
    setBusy(false);
    if (typeof pasted === 'string') toast(pasted);
    else if (pasted.steps.length) setFound(pasted);
    else void amounts(pasted);
  };

  return (
    <>
      <Row>
        <Text className="flex-1">Have it written down?</Text>
        <Button
          size="sm"
          variant="secondary"
          icon={ClipboardPaste}
          label="Paste recipe"
          loading={busy}
          onPress={() => void paste()}
        />
      </Row>
      <Sheet
        open={found !== null}
        onClose={() => setFound(null)}
        label="Use your written steps too?">
        <View className="gap-3 px-5 pt-1">
          <View className="gap-1">
            <Text variant="subheading">Use your written steps too?</Text>
            <Text tone="muted">Your amounts go in either way.</Text>
          </View>
          <View className="gap-2.5 pt-1">
            <Button
              size="lg"
              label="Just the ingredients"
              onPress={() => found && void amounts(found)}
            />
            <Button
              size="lg"
              variant="secondary"
              label="Use my steps too"
              onPress={() => found && void keep(() => withSteps(found), 'Your steps are in')}
            />
          </View>
        </View>
      </Sheet>
    </>
  );
}
