import { Platform, View } from 'react-native';

import { Text } from '@/ui';

/**
 * The name under the photo on a creator's page and your own: 22 from the photo's edge to the top of its capitals,
 * and 22 from their feet to the capitals of what's under it, as seen (owner, 2026-12-30; measured on an iPhone
 * simulator). iOS sets these capitals low in their line. It stands in the header's own gaps, 20 above and 8 below.
 * `caption`: small words are under it.
 */
const ROOM = Platform.select({ ios: { above: 5.5, below: -4 }, default: { above: -2, below: 4 } });

export function HeaderName({ name, caption = false }: { name: string; caption?: boolean }) {
  return (
    // On a View: the serif text has margins of its own (`serifStyle`), which these would replace.
    <View style={{ marginTop: ROOM.above, marginBottom: ROOM.below + (caption ? 1 : 0) }}>
      <Text variant="title" className="text-center">
        {name}
      </Text>
    </View>
  );
}
