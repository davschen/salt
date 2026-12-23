import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Chapter } from '@/lib/chapters';
import { amount } from '@/lib/ingredients';
import type { StepLine } from '@/lib/steps';
import { Button, Divider, haptic, Icon, Text } from '@/ui';

import { useDraft } from './draft-store';
import { Chips } from './ingredient-row';

type Row = StepLine & { at: Chapter[] };

/** Every ingredient once, repeats added up, with the steps it's in. */
function gather(parts: Chapter[], linesOf: (id: string) => StepLine[]): Row[] {
  const rows = new Map<string, Row>();
  for (const part of parts)
    for (const line of linesOf(part.key)) {
      const key = `${line.name.trim().toLowerCase()}|${line.qty === null ? '' : line.unit}`;
      const had = rows.get(key);
      if (!had) rows.set(key, { ...line, at: [part] });
      else
        rows.set(key, {
          ...had,
          qty: had.qty === null || line.qty === null ? had.qty : had.qty + line.qty,
          ...((had.guess || line.guess) && { guess: true }),
          at: had.at.includes(part) ? had.at : [...had.at, part],
        });
    }
  return [...rows.values()];
}

/**
 * The recipe's ingredients in one closed row, with how many amounts are still guesses. It opens to
 * the list as fans see it; changing one happens in its step, where tapping it goes. One that fits
 * no step asks for it here.
 */
export function IngredientsSection({
  list,
  guesses,
  onCheck,
  onStep,
}: {
  list: Chapter[];
  /** Zero while Salt works, too: there's nothing to check yet. */
  guesses: number;
  onCheck: () => void;
  onStep: (id: string) => void;
}) {
  const { steps, leftover, listIngredients } = useDraft();
  const [open, setOpen] = useState(false);
  const parts = list.filter((c) => c.name !== 'Intro');
  const linesOf = (id: string) => steps.find((s) => s.id === id)?.ingredients ?? [];
  const rows = gather(parts, linesOf);
  const title =
    rows.length === 0
      ? 'Ingredients'
      : rows.length === 1
        ? '1 ingredient'
        : `${rows.length} ingredients`;

  return (
    <View>
      <View className="min-h-14 flex-row items-center gap-3 pr-5">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={title}
          disabled={!rows.length}
          onPress={() => {
            haptic('select');
            setOpen(!open);
          }}
          className="min-h-14 flex-1 flex-row items-center gap-1.5 pl-5">
          <Text>{title}</Text>
          {rows.length ? (
            <Icon icon={open ? ChevronUp : ChevronDown} size={20} tone="muted" />
          ) : null}
        </Pressable>
        {guesses ? <Button size="sm" label={`${guesses} to check`} onPress={onCheck} /> : null}
      </View>
      {open
        ? rows.map((row) => {
            const steps = `${row.at.length > 1 ? 'Steps' : 'Step'} ${row.at
              .map((p) => p.name.replace('Step ', ''))
              .join(', ')}`;
            const much = `${row.guess ? 'About ' : ''}${amount(row)}`;
            return (
              <Pressable
                key={`${row.name}-${row.unit}`}
                accessibilityRole="button"
                accessibilityLabel={[much, row.name, steps].filter(Boolean).join(', ')}
                accessibilityHint="Goes to the step"
                onPress={() => onStep(row.at[0].key)}
                className="px-5">
                <Divider strength="subtle" />
                <View className="min-h-11 flex-row items-center gap-3 py-2">
                  <Text tone={row.guess ? 'subtle' : 'muted'} className="w-24">
                    {much}
                  </Text>
                  <Text className="flex-1">{row.name}</Text>
                  <Text variant="caption" tone="subtle">
                    {steps}
                  </Text>
                </View>
              </Pressable>
            );
          })
        : null}
      {leftover.length && parts.length ? (
        <View className="gap-2 px-5 pt-1 pb-2">
          <Text variant="label">{`Which step uses ${leftover[0].name}?`}</Text>
          <Chips>
            {parts.map((part) => (
              <Button
                key={part.key}
                size="sm"
                variant="secondary"
                label={part.name}
                onPress={() => {
                  listIngredients(part.key, [...linesOf(part.key), leftover[0]]);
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
      ) : null}
    </View>
  );
}
