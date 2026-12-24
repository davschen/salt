import { View } from 'react-native';

import { Button, Sheet, Text } from '@/ui';

/** Before publishing or saving with amounts Salt guessed that nobody has been over. */
export function GuessesSheet({
  open,
  count,
  paid,
  verb,
  onClose,
  onCheck,
  onPublish,
}: {
  open: boolean;
  count: number;
  paid: boolean;
  verb: 'Publish' | 'Save';
  onClose: () => void;
  onCheck: () => void;
  /** With the guesses as they are, or without those amounts. */
  onPublish: (estimates: boolean) => void;
}) {
  const title = count === 1 ? '1 amount is a guess' : `${count} amounts are guesses`;
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <View className="gap-3 px-5 pt-1">
        <View className="gap-1">
          <Text variant="subheading">{`${title}. Check ${count === 1 ? 'it' : 'them'}?`}</Text>
          <Text tone="muted">
            {paid ? 'Subscribers pay for exact amounts.' : 'You didn’t say these in the video.'}
          </Text>
        </View>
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
            label={`${verb} without amounts`}
            onPress={() => onPublish(false)}
          />
        </View>
      </View>
    </Sheet>
  );
}
