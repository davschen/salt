import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text, type TextTone } from './text';

/**
 * A step in a recipe's overview: its picture, name and words, with room at the end. Cook mode's
 * overview and the one a creator checks before publishing look the same because of it.
 */
export function StepRow({
  picture,
  name,
  nameTone = 'muted',
  aside,
  children,
  end,
}: {
  /** Fills the picture's place (a `Thumb`). */
  picture: ReactNode;
  name: string;
  nameTone?: TextTone;
  /** Beside the name. */
  aside?: ReactNode;
  /** The words, and anything under them. */
  children: ReactNode;
  end?: ReactNode;
}) {
  return (
    <>
      {picture}
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text variant="label" tone={nameTone} className="flex-1">
            {name}
          </Text>
          {aside}
        </View>
        {children}
      </View>
      {end}
    </>
  );
}

/** Where a step's picture goes: the size and shape every step has. */
export function StepPicture({ children }: { children: ReactNode }) {
  return <View className="h-20 w-16 overflow-hidden rounded-sm bg-secondary">{children}</View>;
}
