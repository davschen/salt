import { View } from 'react-native';

import { Text, type TextProps } from '@/ui';

/** Its last two words stay together, so a last line never has one alone (owner, 2026-12-25). */
export const paired = (words: string) => words.replace(/ (\S+)$/, '\u00a0$1');

/**
 * Small text of a sentence or two: the second starts its own line when both don't fit on one, and no line ends
 * on one word alone.
 */
export function Sentences({
  children,
  ...text
}: Omit<TextProps, 'children'> & { children: string[] }) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={children.join(' ')}
      className="flex-row flex-wrap gap-x-1">
      {children.map((sentence) => (
        <Text key={sentence} {...text}>
          {paired(sentence)}
        </Text>
      ))}
    </View>
  );
}
