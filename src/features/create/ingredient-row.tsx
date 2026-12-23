import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import {
  amount,
  formatQty,
  ingredientLine,
  parseIngredients,
  unitLabel,
  unitsFor,
} from '@/lib/ingredients';
import type { StepLine } from '@/lib/steps';
import { Button, haptic, Text } from '@/ui';

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
/** The units to offer when a line's number can't stand alone ("2 pasta"), else null. */
const asks = (line: StepLine) => (line.counted ? null : unitsFor(line));
/** Whether it still needs an answer before it reads right. */
export const unsettled = (line: StepLine) => asks(line) !== null;

/**
 * An ingredient, the name left and its amount right. Tapped, it's a line you type in: return
 * keeps it (a guessed amount is yours then), an emptied one goes. A bare number on something
 * nobody counts asks for its unit in one tap.
 */
export function IngredientRow({
  line,
  note,
  onChange,
}: {
  line: StepLine;
  /** Under the name: the step it's from. */
  note?: string;
  /** What it becomes: nothing when it's emptied, several when you paste a list. */
  onChange: (lines: StepLine[]) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const units = asks(line);
  const had = line.qty === null ? 'As needed' : amount(line);

  if (typed !== null)
    return (
      <LineField
        value={typed}
        onChange={setTyped}
        label={`Change ${line.name}`}
        focus
        onDone={() => {
          setTyped(null);
          const next = parseIngredients(typed);
          // An amount with no name: nothing to keep it under.
          if (typed.trim() && !next.some((l) => l.name)) return;
          onChange(
            next.map((l) =>
              // Still "just 2" if it came back as it was.
              line.counted && !l.unit && l.qty === line.qty ? { ...l, counted: true } : l,
            ),
          );
        }}
      />
    );
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${capital(line.name)}, ${line.guess ? 'about ' : ''}${had}${note ? `. ${note}` : ''}`}
        accessibilityHint="Changes it"
        onPress={() => {
          haptic('select');
          setTyped(ingredientLine(line));
        }}
        className="min-h-11 flex-row items-center gap-3 py-2">
        <View className="flex-1">
          <Text>{capital(line.name)}</Text>
          {note ? (
            <Text variant="caption" tone="subtle">
              {note}
            </Text>
          ) : null}
        </View>
        <Text variant="label" tone={line.guess || line.qty === null ? 'subtle' : 'text'}>
          {line.guess ? `About ${had}` : had}
        </Text>
      </Pressable>
      {units ? (
        <Chips>
          {units.map((unit) => (
            <Button
              key={unit}
              size="sm"
              variant="secondary"
              label={unitLabel(unit, line.qty!)}
              onPress={() => onChange([{ ...line, unit }])}
            />
          ))}
          <Button
            size="sm"
            variant="secondary"
            label={`Just ${formatQty(line.qty!)}`}
            onPress={() => onChange([{ ...line, counted: true }])}
          />
        </Chips>
      ) : null}
    </>
  );
}

/** The field that adds ingredients; it stays open for the next one. */
export function AddIngredient({ onAdd }: { onAdd: (lines: StepLine[]) => void }) {
  const [typed, setTyped] = useState('');
  const add = (text = typed) => {
    const lines = parseIngredients(text).filter((l) => l.name);
    if (!lines.length) return;
    haptic('select');
    onAdd(lines);
    setTyped('');
  };
  return (
    <LineField
      value={typed}
      onChange={(text) => (text.includes('\n') ? add(text) : setTyped(text))}
      label="Add an ingredient"
      placeholder="Add an ingredient"
      onDone={() => add()}
    />
  );
}

function LineField({
  value,
  onChange,
  label,
  placeholder,
  focus = false,
  onDone,
}: {
  value: string;
  onChange: (text: string) => void;
  label: string;
  placeholder?: string;
  focus?: boolean;
  onDone: () => void;
}) {
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  return (
    <TextInput
      // Several lines only so that a pasted list arrives as lines; return is done.
      multiline
      submitBehavior="blurAndSubmit"
      returnKeyType="done"
      autoFocus={focus}
      value={value}
      onChangeText={onChange}
      onBlur={onDone}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={subtle}
      className="web:field-sizing-content min-h-11 py-2.5 font-body text-body text-text"
    />
  );
}

/** A line of small buttons that scrolls sideways, to the screen's edge. */
export function Chips({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="always"
      showsHorizontalScrollIndicator={false}
      className="grow-0"
      contentContainerClassName="items-center gap-2 pb-2.5">
      {children}
    </ScrollView>
  );
}
