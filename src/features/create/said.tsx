import { View } from 'react-native';

import { amount } from '@/lib/ingredients';
import type { Step } from '@/lib/steps';
import { Button, Text } from '@/ui';

/** The recipe and the video give different amounts of something: which is right? */
export function Said({
  says,
  line,
  onAnswer,
}: {
  says: NonNullable<Step['says']>;
  line: Step['ingredients'][number];
  onAnswer: (use: boolean) => void;
}) {
  const said = amount({ ...says, name: '' });
  return (
    <View className="mt-auto gap-2">
      <Text variant="label" numberOfLines={1}>{`${line.name}: you say ${said} in the video`}</Text>
      <View className="flex-row gap-2">
        <Button size="sm" label={`Use ${said}`} onPress={() => onAnswer(true)} />
        <Button
          size="sm"
          variant="secondary"
          label={`Keep ${amount(line)}`}
          onPress={() => onAnswer(false)}
        />
      </View>
    </View>
  );
}
