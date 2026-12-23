import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import {
  amount,
  formatQty,
  ingredientLine,
  parseIngredient,
  parseIngredients,
  unitLabel,
  unitsFor,
} from '@/lib/ingredients';
import type { StepLine } from '@/lib/steps';
import { Button, haptic, Text } from '@/ui';

/** `counted`: the creator said a bare number is right ("Just 2"). */
type Line = StepLine;

/** The units to offer when a line's number can't stand alone ("2 pasta"), else null. */
const asks = (line: Line) => (line.counted ? null : unitsFor(line));
const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const ROW = 44;

/** What the ingredients list is up to: the line in the field, and the row it's changing, if any. */
export function useIngredientEntry(lines: Line[], save: (lines: Line[]) => void) {
  const [typed, setTyped] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const missing = (all: Line[]) => all.findIndex((l) => asks(l));

  /**
   * Puts what's typed on the list: in place of the row being changed, else at the end (several
   * pasted lines become a row each). A row emptied out goes. An amount with no name stays put.
   */
  const add = (text: string): { all: Line[]; left: boolean } => {
    const old = editing === null ? undefined : lines[editing];
    const left = text.split('\n').filter((l) => l.trim() && !parseIngredient(l).name);
    if (left.length || (!text.trim() && !old)) return { all: lines, left: left.length > 0 };
    // Still "Just 2" if the line came back as it was.
    const next = parseIngredients(text).map((l): Line =>
      old?.counted && l.qty === old.qty && l.name === old.name && !l.unit
        ? { ...old, guess: undefined }
        : l,
    );
    const all = [...lines];
    all.splice(editing ?? lines.length, old ? 1 : 0, ...next);
    haptic('select');
    save(all);
    setTyped('');
    setEditing(null);
    return { all, left: false };
  };

  return {
    field,
    lines,
    typed,
    setTyped,
    editing,
    add,
    /** A tapped row goes back into the field as you'd type it, and stays on the list, dimmed. */
    edit: (at: number) => {
      if (at === editing) return;
      const { all, left } = add(typed);
      // An amount with no name yet: nothing to keep it under, so it's finished first.
      if (left) return;
      const line = lines[at];
      // The line just finished may have gone, or become several.
      setEditing(all.indexOf(line));
      setTyped(ingredientLine(line));
      setTimeout(() => field.current?.focus(), 0);
    },
    /** The answer to a bare number: its unit, or that the number is right. */
    answer: (at: number, patch: Partial<Line>) =>
      save(lines.map((l, i) => (i === at ? { ...l, ...patch } : l))),
    /** The first row whose number needs a unit, unless you're changing it. */
    asking: missing(lines) === editing ? -1 : missing(lines),
    unsettled: missing(lines) >= 0,
    /** Before leaving the step: keeps a line still being typed. Says what's missing, or ''. */
    settle: () => {
      const { all, left } = add(typed);
      const at = missing(all);
      if (at >= 0) return `Pick a unit for ${all[at].name}`;
      return left ? 'Name the ingredient' : '';
    },
  };
}

/**
 * A chapter's words: its description, then (for a step) its ingredients, scrolling together. The
 * field that adds an ingredient, and any question about one, stay put below, above the keyboard.
 *
 * Type an ingredient, return, and it sorts itself into a row, the name left and the amount
 * right, as on the grocery list. No amount means "As needed". A bare number on something nobody
 * counts asks for its unit in one tap. Tapping a row changes it the way it was made: as a line in
 * the field.
 */
export function ChapterFields({
  name,
  placeholder: prompt,
  text,
  onText,
  words,
  entry,
  onStart,
}: {
  /** The chapter's name ("Intro", "Step 2"). */
  name: string;
  placeholder: string;
  text: string;
  onText: (text: string) => void;
  /** The description's field, to put the cursor in it. */
  words: RefObject<ComponentRef<typeof TextInput> | null>;
  /** Its ingredients; none for an intro. */
  entry: ReturnType<typeof useIngredientEntry> | null;
  /** A field or a row was tapped: the screen makes room for the keyboard. */
  onStart: () => void;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const count = entry?.lines.length ?? 0;
  const open = entry?.editing ?? null;
  /** Heights: the description (rows start under it) and the scrolling part. */
  const [top, setTop] = useState(0);
  const [room, setRoom] = useState(0);
  const atEnd = useRef(true);

  // A new chapter shows from its top; a new row, or one being changed, comes into view.
  const was = useRef({ name, count });
  useEffect(() => {
    const before = was.current;
    was.current = { name, count };
    if (before.name !== name) scroll.current?.scrollTo({ y: 0, animated: false });
    else if (open !== null) scroll.current?.scrollTo({ y: top + open * ROW, animated: true });
    else if (count > before.count) scroll.current?.scrollToEnd({ animated: true });
    // `top` is read, not watched: typing the description mustn't scroll to a row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, open, count]);

  return (
    <View className="shrink">
      <ScrollView
        ref={scroll}
        className="grow-0"
        style={{ minHeight: ROW }}
        onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
        keyboardShouldPersistTaps="always"
        // Pull down past the keyboard's edge and it follows your finger away, even when the
        // words are too short to scroll.
        keyboardDismissMode="interactive"
        alwaysBounceVertical
        showsVerticalScrollIndicator={false}>
        <View
          className={entry ? 'pb-2' : ''}
          onLayout={(e) => {
            const { height } = e.nativeEvent.layout;
            // Typing at the end past the room left: the new line stays in view.
            if (height > top && atEnd.current && words.current?.isFocused())
              scroll.current?.scrollTo({ y: Math.max(0, height - room), animated: false });
            setTop(height);
          }}>
          <TextInput
            ref={words}
            multiline
            scrollEnabled={false}
            accessibilityLabel={`Describe ${name}`}
            onFocus={onStart}
            onSelectionChange={(e) => {
              atEnd.current = e.nativeEvent.selection.end >= text.length;
            }}
            value={text}
            onChangeText={onText}
            placeholder={prompt}
            placeholderTextColor={placeholder}
            // As big as the step text in cook-along mode.
            className="min-h-15 web:field-sizing-content font-heading text-heading text-text"
          />
        </View>
        {entry ? <Rows entry={entry} onStart={onStart} /> : null}
      </ScrollView>
      {entry ? (
        <AddField
          entry={entry}
          onStart={() => {
            onStart();
            // Adding goes at the end; changing a row keeps that row in view (above).
            if (open === null) scroll.current?.scrollToEnd({ animated: true });
          }}
        />
      ) : null}
    </View>
  );
}

type PartProps = { entry: ReturnType<typeof useIngredientEntry>; onStart: () => void };

/** The ingredients as rows; the one being changed is dimmed. */
function Rows({ entry, onStart }: PartProps) {
  const { lines, editing, edit } = entry;
  return (
    <>
      {lines.map((line, i) => {
        const off = i === editing;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${line.name}, ${line.guess ? 'about ' : ''}${amount(line) || 'as needed'}`}
            accessibilityState={{ selected: off }}
            onPress={() => {
              haptic('select');
              onStart();
              edit(i);
            }}
            className="flex-row items-center gap-3 border-t border-background-subtle"
            style={{ height: ROW }}>
            <Text numberOfLines={1} tone={off ? 'subtle' : 'text'} className="flex-1">
              {capital(line.name)}
            </Text>
            {asks(line) && !off ? (
              <View className="rounded-full border border-secondary-subtle bg-secondary px-2.5 py-1">
                <Text variant="label">Pick a unit</Text>
              </View>
            ) : (
              <Text
                variant="label"
                tone={off || line.guess || line.qty === null ? 'subtle' : 'text'}>
                {line.guess ? `About ${amount(line)}` : amount(line) || 'As needed'}
              </Text>
            )}
          </Pressable>
        );
      })}
    </>
  );
}

/** The field that adds a line or changes the row you tapped, under any question about a unit. */
function AddField({ entry, onStart }: PartProps) {
  const { lines, typed, setTyped, editing, add, edit, asking, answer, field } = entry;
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const asked = lines[asking];
  const units = asked ? asks(asked) : null;
  const draft = parseIngredient(typed);
  const count = lines.length;

  return (
    // Its own divider on top, so it stays put while the rows scroll under it.
    <View className="shrink-0 border-t border-background-subtle">
      {asked && units ? (
        <Chips>
          {units.map((unit) => (
            <Button
              key={unit}
              size="sm"
              variant="secondary"
              label={unitLabel(unit, asked.qty!)}
              onPress={() => answer(asking, { unit })}
            />
          ))}
          <Button
            size="sm"
            variant="secondary"
            label={`Just ${formatQty(asked.qty!)}`}
            onPress={() => answer(asking, { counted: true })}
          />
        </Chips>
      ) : null}
      <View className="flex-row items-center gap-3" style={{ height: ROW }}>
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
            if (e.nativeEvent.key !== 'Backspace' || typed) return;
            // Once more on an empty line: the row goes, or the last one comes back to change.
            if (editing !== null) add('');
            else if (count) edit(count - 1);
          }}
          onFocus={onStart}
          accessibilityLabel={editing === null ? 'Add an ingredient' : 'Change the ingredient'}
          placeholder={
            editing !== null
              ? `Return removes ${lines[editing].name}`
              : count
                ? 'Add another'
                : 'Add an ingredient, like 2 cups flour'
          }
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
