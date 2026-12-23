import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { Chapter } from '@/lib/chapters';
import { Button, Divider, Text } from '@/ui';

import { useDraft } from './draft-store';
import { Chips } from './ingredient-row';

/** What the recipe is, above its steps: a row of its own, under a line as wide as its words. */
export function Row({ children }: { children: ReactNode }) {
  return (
    <View className="px-5">
      <Divider strength="subtle" />
      <View className="min-h-14 flex-row items-center gap-3 py-2">{children}</View>
    </View>
  );
}

/** An ingredient that came without a step asks for one. */
export function Leftovers({ parts }: { parts: Chapter[] }) {
  const { steps, leftover, listIngredients } = useDraft();
  if (!leftover.length || !parts.length) return null;
  return (
    <View className="px-5">
      <Divider strength="subtle" />
      <View className="gap-2 pt-4 pb-2">
        <Text variant="label">{`Which step uses ${leftover[0].name}?`}</Text>
        <Chips>
          {parts.map((part) => (
            <Button
              key={part.key}
              size="sm"
              variant="secondary"
              label={part.name}
              onPress={() => {
                const had = steps.find((s) => s.id === part.key)?.ingredients ?? [];
                listIngredients(part.key, [...had, leftover[0]]);
                useDraft.setState({ leftover: leftover.slice(1) });
              }}
            />
          ))}
        </Chips>
        {leftover.length > 1 ? (
          <Text variant="caption" tone="subtle">
            {`${leftover.length - 1} more to place`}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
