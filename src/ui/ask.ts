import { ActionSheetIOS, Alert, Platform } from 'react-native';

let up = 0;
/** One of these is open: nothing should change under it. */
export const asking = () => up > 0;
const answered = (then?: () => void) => () => {
  up -= 1;
  then?.();
};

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
) => {
  up += 1;
  Alert.alert(question, what, [
    // With one verb the way out comes first, as iPhone does it; among several it's last.
    ...(choices.length === 1 ? [{ text: no, style: 'cancel' as const, onPress: answered() }] : []),
    ...choices.map(({ label, onPress, loses }) => ({
      ...{ text: label, onPress: answered(onPress) },
      ...(loses ? { style: 'destructive' as const } : {}),
    })),
    ...(choices.length > 1 ? [{ text: no, style: 'cancel' as const, onPress: answered() }] : []),
  ]);
};

/** A few ways to do one thing (take a photo, or choose one), from the bottom on an iPhone. */
export const offer = (choices: Pick<Choice, 'label' | 'onPress'>[]) => {
  if (Platform.OS !== 'ios')
    return Alert.alert(
      '',
      undefined,
      choices.map(({ label, onPress }) => ({ text: label, onPress })),
      { cancelable: true },
    );
  up += 1;
  ActionSheetIOS.showActionSheetWithOptions(
    { options: [...choices.map((c) => c.label), 'Cancel'], cancelButtonIndex: choices.length },
    (i) => answered(choices[i]?.onPress)(),
  );
};
