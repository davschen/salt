import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { checkLink, errorText, logEvent, useMe, type LinkProblem } from '@/data';
import { haptic, Text } from '@/ui';

import { SITE } from './link';
import { paired } from './sentences';

const WRONG: Record<LinkProblem, string> = {
  letters: 'Use 2 to 30 letters from a to z, numbers or single hyphens',
  taken: 'Somebody has that one already',
  kept: 'Salt needs that one itself',
  often: 'You’ve changed it ten times, and that’s the most',
  none: 'Post a recipe first',
};
/** After the last letter (ms). */
const PAUSE = 400;

/** Your link, and Change, which turns it into a field where it stands. */
export function LinkRow() {
  const link = useMe((m) => m.link);
  const changeLink = useMe((m) => m.changeLink);
  const [wanted, setWanted] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const says = (problem: LinkProblem | null) => {
    setWrong(problem !== null);
    setNote(problem ? WRONG[problem] : '');
  };

  useEffect(() => {
    if (!wanted || wanted === link) return;
    let here = true;
    const id = setTimeout(() => {
      checkLink(wanted).then(
        (problem) => here && says(problem),
        () => {},
      );
    }, PAUSE);
    return () => {
      here = false;
      clearTimeout(id);
    };
  }, [wanted, link]);

  const save = async () => {
    if (!wanted || wanted === link) {
      setWanted(null);
      return says(null);
    }
    setBusy(true);
    try {
      const problem = await changeLink(wanted);
      if (problem) {
        haptic('warning');
        return says(problem);
      }
      haptic('success');
      setWanted(null);
      setWrong(false);
      setNote('Your old link still works.');
    } catch (e) {
      logEvent('error', 'link', errorText(e));
      setNote('Couldn’t change it. Check your connection and try again');
    } finally {
      setBusy(false);
    }
  };

  const changing = wanted !== null;
  return (
    <View className="px-5 py-2">
      <View className="min-h-10 flex-row items-center">
        {changing ? (
          <>
            <Text tone="muted">{`${SITE}/`}</Text>
            <TextInput
              autoFocus
              value={wanted}
              onChangeText={(value) => {
                setWanted(value.toLowerCase().replace(/\s/g, '-'));
                says(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              maxLength={30}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={() => void save()}
              accessibilityLabel="Your link"
              className="min-h-10 min-w-0 flex-1 font-body text-field text-text"
            />
          </>
        ) : (
          <Text numberOfLines={1} className="flex-1">{`${SITE}/${link}`}</Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={changing ? 'Save link' : 'Change link'}
          accessibilityState={{ busy, disabled: wrong }}
          disabled={busy || wrong}
          hitSlop={8}
          onPress={() => {
            if (changing) return void save();
            haptic('tap');
            setNote('');
            setWanted(link);
          }}
          className="min-h-10 justify-center pl-3">
          <Text variant="label" tone={wrong ? 'subtle' : 'muted'}>
            {changing ? 'Save' : 'Change'}
          </Text>
        </Pressable>
      </View>
      {note ? (
        <Text variant="caption" tone="muted" accessibilityLiveRegion="polite" className="pb-1.5">
          {paired(note)}
        </Text>
      ) : null}
    </View>
  );
}
