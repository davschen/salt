import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Text } from './text';

/**
 * A title in a tile's picture, at its bottom, over a fade that keeps it readable on a white plate. The picture is
 * in an `OnVideo`. `small`: for three in a row.
 */
export function TileTitle({
  title,
  small = false,
  frame,
}: {
  title: string;
  small?: boolean;
  /** What the words are in: something that lets them fly, say. */
  frame?: (words: ReactNode) => ReactNode;
}) {
  const scrim = useCSSVariable('--color-scrim') as string;
  const words = (
    <Text variant="label" numberOfLines={2}>
      {title}
    </Text>
  );
  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[`${scrim}00`, `${scrim}AD`, `${scrim}D9`]}
        locations={[0, 0.55, 1]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '56%' }}
      />
      <View className={small ? 'absolute inset-x-1.5 bottom-1.5' : 'absolute inset-x-3 bottom-3'}>
        {frame ? frame(words) : words}
      </View>
    </>
  );
}
