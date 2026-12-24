import { ActionSheetIOS, Alert, Platform } from 'react-native';

type Choice = {
  /** The verb, never "OK". */
  label: string;
  onPress: () => void;
  /** Something is lost: red. */
  loses?: boolean;
};

/**
 * iPhone's alert, for what can't be put back, is about money, or is hard to get back into (design
 * system, "iPhone's or salt's"). What can be put back happens at once, with Undo in a toast.
 */
export const ask = (
  question: string,
  what: string | undefined,
  choices: Choice[],
  /** The way out. */
  no = 'Cancel',
) =>
  Alert.alert(question, what, [
    // With one verb the way out comes first, as iPhone does it; among several it's last.
    ...(choices.length === 1 ? [{ text: no, style: 'cancel' as const }] : []),
    ...choices.map(({ label, onPress, loses }) => ({
      ...{ text: label, onPress },
      ...(loses ? { style: 'destructive' as const } : {}),
    })),
    ...(choices.length > 1 ? [{ text: no, style: 'cancel' as const }] : []),
  ]);

/** A few ways to do one thing (take a photo, or choose one), from the bottom on an iPhone. */
export const offer = (choices: Pick<Choice, 'label' | 'onPress'>[]) => {
  if (Platform.OS !== 'ios')
    return Alert.alert(
      '',
      undefined,
      choices.map(({ label, onPress }) => ({ text: label, onPress })),
      { cancelable: true },
    );
  ActionSheetIOS.showActionSheetWithOptions(
    { options: [...choices.map((c) => c.label), 'Cancel'], cancelButtonIndex: choices.length },
    (i) => choices[i]?.onPress(),
  );
};
