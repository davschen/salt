import { Linking, Pressable } from 'react-native';

import { Text } from '@/ui';

/**
 * Who made a video that isn't the creator's own, as its licence asks: "Video: Serious Eats,
 * CC BY 3.0". When the credit ends in a web address, the words open it instead of showing it.
 */
export function Credit({ children }: { children: string }) {
  const [, words, url] = /^(.*?)\s*(https:\/\/\S+)?$/s.exec(children.trim())!;
  const text = (
    <Text variant="caption" tone="muted" className={url ? 'underline' : undefined}>
      {words || url}
    </Text>
  );
  if (!url) return text;
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={{ top: 6, bottom: 12 }}
      onPress={() => void Linking.openURL(url)}
      className="self-start">
      {text}
    </Pressable>
  );
}
