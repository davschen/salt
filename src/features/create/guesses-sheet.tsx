import { View } from 'react-native';

import { Button, Sheet, Text } from '@/ui';

/** Before publishing with amounts Salt guessed that nobody has been over. */
export function GuessesSheet({
  open,
  count,
  onClose,
  onCheck,
  onPublish,
}: {
  open: boolean;
  count: number;
  onClose: () => void;
  onCheck: () => void;
  /** With the guesses as they are, or without those amounts. */
  onPublish: (estimates: boolean) => void;
}) {
  const title = count === 1 ? '1 amount is a guess' : `${count} amounts are guesses`;
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <View className="gap-3 px-5 pt-1">
        <Text variant="subheading">{`${title}. Check ${count === 1 ? 'it' : 'them'}?`}</Text>
        <Text tone="muted">
          We estimated what you didn’t say or show in the video. Without amounts, those ingredients
          say “As needed”.
        </Text>
        <View className="gap-2.5 pt-1">
          <Button size="lg" label={count === 1 ? 'Check it' : 'Check them'} onPress={onCheck} />
          <Button
            size="lg"
            variant="secondary"
            label={count === 1 ? 'Use it' : 'Use them'}
            onPress={() => onPublish(true)}
          />
          <Button
            size="lg"
            variant="secondary"
            label="Publish without amounts"
            onPress={() => onPublish(false)}
          />
        </View>
      </View>
    </Sheet>
  );
}
