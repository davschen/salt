import { Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import type { Ingredient } from '@/data';
import {
  amount,
  formatQty,
  ingredientLine,
  parseIngredient,
  parseIngredients,
  parseQty,
  UNIT_CHOICES,
  unitLabel,
  unitsFor,
} from '@/lib/ingredients';
import { Button, haptic, IconButton, Text } from '@/ui';

/** `counted`: the creator said a bare number is right ("Just 2"). */
export type Line = Ingredient & { counted?: true };

/** The units to offer when a line's number can't stand alone ("2 pasta"), else null. */
const asks = (line: Line) => (line.counted ? null : unitsFor(line));
const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const ROW = 44;

/** What the ingredients list is up to: the line being typed and the row whose amount is open. */
export function useIngredientEntry(lines: Line[], save: (lines: Line[]) => void) {
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const missing = (all: Line[]) => {
    const at = all.findIndex((l) => asks(l));
    return at < 0 ? null : at;
  };

  /** Turns what's typed (or several pasted lines) into rows. An amount with no name stays. */
  const add = (text: string) => {
    const all = [...lines, ...parseIngredients(text)];
    const left = text.split('\n').filter((l) => l.trim() && !parseIngredient(l).name);
    if (all.length > lines.length) {
      haptic('select');
      save(all);
    }
    setTyped(left.join(' ').trim());
    setOpen(missing(all));
    return { all, left: left.length > 0 };
  };

  return {
    lines,
    typed,
    setTyped,
    open,
    setOpen,
    add,
    save,
    unsettled: missing(lines) !== null,
    /** Before leaving the step: keeps a line still being typed. Says what's missing, or ''. */
    settle: () => {
      const { all, left } = typed.trim() ? add(typed) : { all: lines, left: false };
      const at = missing(all);
      setOpen(at);
      if (at !== null) return `Pick a unit for ${all[at].name}`;
      return left ? 'Name the ingredient' : '';
    },
  };
}

/**
 * A step's ingredients: type a line, return, and it sorts itself into a row, the name left and
 * the amount right, as on the grocery list. No amount means "As needed". A bare number on
 * something nobody counts asks for its unit in one tap. Tap an amount to change it, a name to
 * retype the line. The rows scroll once the room runs out; the field and any question stay put.
 */
export function IngredientList({
  entry,
  onStart,
}: {
  entry: ReturnType<typeof useIngredientEntry>;
  /** The field or a row was tapped: the screen makes room for the rows. */
  onStart: () => void;
}) {
  const { lines, typed, setTyped, open, setOpen, add, save } = entry;
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const opened = open === null ? undefined : lines[open];
  const units = opened ? asks(opened) : null;
  const changing = opened && !units;
  const draft = parseIngredient(typed);

  const count = lines.length;
  useEffect(() => {
    if (open === null) scroll.current?.scrollToEnd({ animated: true });
    else scroll.current?.scrollTo({ y: open * ROW, animated: true });
  }, [open, count]);

  const change = (patch: Partial<Line>) =>
    save(lines.map((l, i) => (i === open ? { ...l, ...patch } : l)));
  const drop = (at: number) => save(lines.filter((_, i) => i !== at));
  /** Back into the field as text. */
  const retype = (at: number) => {
    if (typed.trim()) return;
    setTyped(ingredientLine(lines[at]));
    drop(at);
    setOpen(null);
    setTimeout(() => field.current?.focus(), 0);
  };

  return (
    <View
      className="shrink border-t border-background-subtle"
      // Room for the field (or the amount editor) and a row or two, whatever else is on screen.
      style={{ minHeight: ROW * (1 + (opened ? 2 : Math.min(count, 2))) }}>
      <ScrollView
        ref={scroll}
        className="grow-0"
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}>
        {lines.map((line, i) => (
          <View
            key={i}
            className="flex-row items-center border-b border-background-subtle"
            style={{ height: ROW }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Retype ${line.name}`}
              onPress={() => retype(i)}
              className="h-full flex-1 justify-center">
              <Text numberOfLines={1}>{capital(line.name)}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Amount of ${line.name}, ${amount(line) || 'as needed'}`}
              accessibilityState={{ expanded: open === i }}
              onPress={() => {
                haptic('select');
                onStart();
                setOpen(open === i ? null : i);
              }}
              className="h-full min-w-11 items-end justify-center pl-3">
              {asks(line) || open === i ? (
                <View className="rounded-full border border-secondary-subtle bg-secondary px-2.5 py-1">
                  <Text variant="label">
                    {asks(line) ? 'Pick a unit' : amount(line) || 'As needed'}
                  </Text>
                </View>
              ) : (
                <Text variant="label" tone={line.qty === null ? 'subtle' : 'text'}>
                  {amount(line) || 'As needed'}
                </Text>
              )}
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {opened && units ? (
        <Chips>
          {units.map((unit) => (
            <Button
              key={unit}
              size="sm"
              variant="secondary"
              label={unitLabel(unit, opened.qty!)}
              onPress={() => {
                change({ unit });
                setOpen(null);
              }}
            />
          ))}
          <Button
            size="sm"
            variant="secondary"
            label={`Just ${formatQty(opened.qty!)}`}
            onPress={() => {
              change({ counted: true });
              setOpen(null);
            }}
          />
          <Button
            size="sm"
            variant="secondary"
            label="Other"
            onPress={() => change({ counted: true })}
          />
        </Chips>
      ) : null}

      {changing ? (
        <AmountEditor
          key={open}
          line={opened}
          onChange={change}
          onClose={() => setOpen(null)}
          onRemove={() => {
            drop(open!);
            setOpen(null);
          }}
        />
      ) : (
        <View className="shrink-0 flex-row items-center gap-3" style={{ height: ROW }}>
          {/* Multiline only so that pasted lines arrive as lines; return adds the row. */}
          <TextInput
            ref={field}
            multiline
            submitBehavior="submit"
            returnKeyType="next"
            value={typed}
            onChangeText={(text) => (text.includes('\n') ? add(text) : setTyped(text))}
            onSubmitEditing={() => add(typed)}
            onKeyPress={(e) => {
              if (e.nativeEvent.key === 'Backspace' && !typed && count) retype(count - 1);
            }}
            onFocus={onStart}
            accessibilityLabel="Add an ingredient"
            placeholder={count ? 'Add another' : 'Add an ingredient, like 2 cups flour'}
            placeholderTextColor={placeholder}
            className="h-11 flex-1 py-2.5 font-body text-body text-text"
          />
          {/* How the line will sort, where its amount will land. */}
          {draft.name ? (
            <Text variant="label" tone="subtle">
              {amount(draft) || 'As needed'}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** A line of small buttons that scrolls sideways. */
function Chips({ children }: { children: ReactNode }) {
  return (
    <View className="-mx-5 shrink-0" style={{ height: ROW }}>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="items-center gap-2 px-5">
        {children}
      </ScrollView>
    </View>
  );
}

/** The amount of one row: a number, "As needed" or a unit (which closes it), and Remove. */
function AmountEditor({
  line,
  onChange,
  onClose,
  onRemove,
}: {
  line: Line;
  onChange: (patch: Partial<Line>) => void;
  onClose: () => void;
  onRemove: () => void;
}) {
  const [text, setText] = useState(line.qty === null ? '' : formatQty(line.qty));
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const none = () => {
    setText('');
    onChange({ qty: null, unit: '' });
  };
  const pick = (unit: string) => {
    onChange({ unit, qty: line.qty ?? 1, counted: true });
    onClose();
  };
  return (
    <View className="shrink-0">
      <View className="flex-row items-center gap-2" style={{ height: ROW }}>
        {/* Which row this is: the rows above may have scrolled. */}
        <Text numberOfLines={1} className="mr-1 flex-1">
          {capital(line.name)}
        </Text>
        <TextInput
          value={text}
          onChangeText={(value) => {
            setText(value);
            const qty = parseQty(value);
            if (qty !== null) onChange({ qty, counted: true });
          }}
          onBlur={() => {
            if (parseQty(text) === null) none();
          }}
          keyboardType="numbers-and-punctuation"
          returnKeyType="done"
          onSubmitEditing={onClose}
          selectTextOnFocus
          accessibilityLabel={`How much ${line.name}`}
          placeholder="Amount"
          placeholderTextColor={placeholder}
          className="h-9 w-20 rounded-sm bg-secondary px-3 font-body text-body text-text"
        />
        <Button
          size="sm"
          variant={line.qty === null ? 'primary' : 'secondary'}
          accessibilityState={{ selected: line.qty === null }}
          label="As needed"
          onPress={() => {
            none();
            onClose();
          }}
        />
        <IconButton icon={Trash2} iconSize={20} label={`Remove ${line.name}`} onPress={onRemove} />
      </View>
      <Chips>
        {['', ...UNIT_CHOICES].map((unit) => {
          const on = line.qty !== null && line.unit === unit;
          return (
            <Button
              key={unit}
              size="sm"
              variant={on ? 'primary' : 'secondary'}
              accessibilityState={{ selected: on }}
              label={unit ? unitLabel(unit, line.qty ?? 1) : 'No unit'}
              onPress={() => pick(unit)}
            />
          );
        })}
      </Chips>
    </View>
  );
}
