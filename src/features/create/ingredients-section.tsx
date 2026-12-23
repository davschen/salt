import { useState } from 'react';
import { View } from 'react-native';

import type { Chapter } from '@/lib/chapters';
import type { StepLine } from '@/lib/steps';
import { Button, Divider, Text } from '@/ui';

import { useDraft } from './draft-store';
import { AddIngredient, Chips, IngredientRow } from './ingredient-row';

/**
 * Every ingredient of the recipe in one list, each saying which step it's from: the main place to
 * check them. They belong to the steps, so changing one here changes it there. One without a step
 * asks for it.
 */
export function IngredientsSection({ list, onPaste }: { list: Chapter[]; onPaste: () => void }) {
  const { steps, leftover, listIngredients } = useDraft();
  /** Just added here, waiting for a step. */
  const [added, setAdded] = useState<StepLine[]>([]);
  const parts = list.filter((c) => c.name !== 'Intro');
  const linesOf = (id: string) => steps.find((s) => s.id === id)?.ingredients ?? [];
  const homeless = [...added, ...leftover];

  const place = (lines: StepLine[], id: string) => listIngredients(id, [...linesOf(id), ...lines]);
  const add = (lines: StepLine[]) => {
    if (parts.length === 1) place(lines, parts[0].key);
    else setAdded([...added, ...lines]);
  };
  /** Those just added go together; the recipe's own one at a time. */
  const asking = added.length ? added : homeless.slice(0, 1);
  const answer = (id: string) => {
    place(asking, id);
    if (added.length) setAdded([]);
    else useDraft.setState({ leftover: leftover.slice(1) });
  };

  return (
    <View className="px-5 pt-3.5">
      <View className="flex-row items-center justify-between gap-3 pb-1">
        <Text variant="label" tone="muted">
          Ingredients
        </Text>
        <Button size="sm" variant="secondary" label="Paste my recipe" onPress={onPaste} />
      </View>
      {parts.flatMap((part) =>
        linesOf(part.key).map((line, i) => (
          <View key={`${part.key}-${i}-${line.name}`}>
            <IngredientRow
              line={line}
              note={part.name}
              onChange={(next) =>
                listIngredients(part.key, linesOf(part.key).toSpliced(i, 1, ...next))
              }
            />
            <Divider strength="subtle" />
          </View>
        )),
      )}
      {asking.length ? (
        <View className="gap-2 pt-2.5">
          <Text variant="label">
            {asking.length === 1 ? `Which step uses ${asking[0].name}?` : 'Which step uses these?'}
          </Text>
          <Chips>
            {parts.map((part) => (
              <Button
                key={part.key}
                size="sm"
                variant="secondary"
                label={part.name}
                onPress={() => answer(part.key)}
              />
            ))}
          </Chips>
          {homeless.length > asking.length ? (
            <Text variant="caption" tone="subtle" className="pb-2.5">
              {`${homeless.length - asking.length} more to place`}
            </Text>
          ) : null}
        </View>
      ) : null}
      {parts.length ? <AddIngredient onAdd={add} /> : null}
    </View>
  );
}
