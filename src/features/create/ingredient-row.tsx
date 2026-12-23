import { Check, Plus } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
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
import { Button, Divider, haptic, Icon, IconButton, IngredientLine, Text } from '@/ui';

import { writing } from './writing';

/** The units to offer when a line's number can't stand alone ("2 pasta"), else null. */
const asks = (line: StepLine) => (line.counted ? null : unitsFor(line));
/** Whether it still needs an answer before it reads right. */
export const unsettled = (line: StepLine) => asks(line) !== null;
/** Brings a field that just opened to where the keyboard doesn't cover it. */
export type Reveal = (field: ComponentRef<typeof View>) => void;

/**
 * An ingredient of a step, as fans see it. Tapped, it's a line
 * you type in: ✓ or return keeps it (a guessed amount is yours then), an emptied one
 * goes. A bare number on something nobody counts asks for its unit in one tap.
 */
export function IngredientRow({
  line,
  editing,
  onEdit,
  onReveal,
  onChange,
  onRight,
}: {
  line: StepLine;
  editing: boolean;
  /** Opens it, or closes it. */
  onEdit: (editing: boolean) => void;
  onReveal: Reveal;
  /** What it becomes: nothing when it's emptied, several when you paste a list. */
  onChange: (lines: StepLine[]) => void;
  /** You said it's right, after `onChange` if you changed it. */
  onRight: (wasGuess: boolean) => void;
}) {
  const units = asks(line);
  const was = ingredientLine(line);
  const much = line.qty === null ? '' : amount(line);

  /** What you typed takes the line's place; `right`: also when it's still the same. */
  const keep = (typed: string, right: boolean) => {
    if (!right && typed === was) return;
    const next = parseIngredients(typed);
    // An amount with no name: nothing to keep it under.
    if (typed.trim() && !next.some((l) => l.name)) return;
    onChange(
      next.map((l) =>
        // Still "just 2" if it came back as it was.
        line.counted && !l.unit && l.qty === line.qty ? { ...l, counted: true } : l,
      ),
    );
  };
  if (editing)
    return (
      <LineField
        start={was}
        label={`Change ${line.name}`}
        onReveal={onReveal}
        onDone={(typed) => {
          keep(typed, true);
          onRight(Boolean(line.guess));
        }}
        onLeave={(typed) => {
          keep(typed, false);
          onEdit(false);
        }}
      />
    );
  return (
    <>
      <Divider strength="subtle" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[line.guess && much ? `about ${much}` : much, line.name]
          .filter(Boolean)
          .join(' ')}
        accessibilityHint="Changes it"
        onPress={() => {
          haptic('select');
          onEdit(true);
        }}>
        <IngredientLine
          name={line.name}
          amount={line.guess && much ? `About ${much}` : much || 'As needed'}
          quiet={line.guess || !much}
        />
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

/** "Add ingredient": a line to type in, which stays open for the next one. */
export function AddIngredient({
  name,
  onReveal,
  onAdd,
}: {
  /** The step's. */
  name: string;
  onReveal: Reveal;
  onAdd: (lines: StepLine[]) => void;
}) {
  /** Which one you're adding; none while it's closed. */
  const [nth, setNth] = useState(0);
  const add = (typed: string) => {
    const lines = parseIngredients(typed).filter((l) => l.name);
    if (lines.length) onAdd(lines);
    return lines.length > 0;
  };
  if (nth)
    return (
      <LineField
        key={nth}
        start=""
        label={`New ingredient for ${name}`}
        placeholder="2 tbsp butter"
        add
        onReveal={onReveal}
        onDone={(typed) => {
          if (add(typed)) haptic('select');
          setNth(typed.trim() ? nth + 1 : 0);
        }}
        onLeave={(typed) => {
          add(typed);
          setNth(0);
        }}
      />
    );
  return (
    <>
      <Divider strength="subtle" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add ingredient to ${name}`}
        onPress={() => setNth(1)}
        className="min-h-11 flex-row items-center gap-3">
        <Text tone="muted" className="flex-1">
          Add ingredient
        </Text>
        {/* Out by the air in the icon, so the plus itself ends where the amounts do. */}
        <View className="-mr-0.75">
          <Icon icon={Plus} size={16} tone="muted" />
        </View>
      </Pressable>
    </>
  );
}

/** One line you type in, with a button that ends it. */
function LineField({
  start,
  label,
  placeholder,
  add = false,
  onReveal,
  onDone,
  onLeave,
}: {
  start: string;
  label: string;
  placeholder?: string;
  /** A new one, not a change. */
  add?: boolean;
  onReveal: Reveal;
  /** The button, or return. */
  onDone: (typed: string) => void;
  /** You tapped somewhere else. */
  onLeave: (typed: string) => void;
}) {
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const [typed, setTyped] = useState(start);
  const box = useRef<ComponentRef<typeof View>>(null);
  // Done once: closing takes the keyboard away, which looks like leaving.
  const over = useRef(false);
  const end = (how: (typed: string) => void) => {
    if (over.current) return;
    over.current = true;
    how(typed);
  };
  const reveal = useRef(onReveal);
  useEffect(() => {
    if (box.current) reveal.current(box.current);
    // It opens with the cursor in it, which isn't always told. However it closes (tapped elsewhere,
    // ✓, or the next one opening), it's over.
    writing.onFocus();
    return writing.onBlur;
  }, []);
  return (
    <View ref={box}>
      {/* The row itself, only a little darker, from edge to edge of the screen: under the step's
          picture, and nothing moves. 24 and 5: the picture and margins either side of the list. */}
      <View
        pointerEvents="none"
        className="absolute inset-y-0 -right-5 -left-24 bg-background-subtle"
      />
      <Divider strength="subtle" />
      <View className="min-h-11 flex-row items-center gap-3">
        <TextInput
          // Several lines only so that a pasted list arrives as lines; return is done.
          multiline
          submitBehavior="submit"
          returnKeyType="done"
          autoFocus
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={() => end(onDone)}
          onBlur={() => end(onLeave)}
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={subtle}
          className="web:field-sizing-content flex-1 py-2 font-body text-body text-text"
        />
        {add ? (
          <Button size="sm" variant="secondary" label="Add" onPress={() => end(onDone)} />
        ) : (
          <IconButton
            icon={Check}
            label="Looks right"
            variant="secondary"
            onPress={() => end(onDone)}
          />
        )}
      </View>
    </View>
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
