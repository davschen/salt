import { Minus, Plus, Timer } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { readTiming, type Timing } from '@/data';
import type { Chapter } from '@/lib/chapters';
import { placed, wordsOf, type Step } from '@/lib/steps';
import { comesBack, describeTiming, parseWait, waitWords, type Wait } from '@/lib/timing';
import { Button, Divider, haptic, Icon, IconButton, Sheet, Text, toast } from '@/ui';

import { useDraft } from './draft-store';

/** How long after your last change the steps' timing is read again. */
const SETTLED = 900;
/** Couldn't be read: again after this long, and then longer. Once it's posted the server tries too. */
const AGAIN = [8_000, 30_000, 90_000];

/** Reads each step's timing from its words, whenever they've changed and Salt isn't writing. */
export function useTimings(list: Chapter[], ready: boolean) {
  const { steps } = useDraft();
  const text = wordsOf(steps);
  const texts = list.map((c) => (c.name === 'Intro' ? '' : (text[c.key] ?? '')));
  // What was read, so the same words aren't read again.
  const reading = JSON.stringify(texts);
  useEffect(() => {
    if (!ready || useDraft.getState().timingOf === reading) return;
    let live = true;
    let tries = 0;
    const look = () => {
      const { title, recipe, raw, heard, looked, steps: now } = useDraft.getState();
      const starts = placed(now).map((s) => s.start);
      const notes = { recipe: recipe?.text ?? raw, starts, cues: heard, seen: looked };
      void readTiming(title, JSON.parse(reading) as string[], notes).then((read) => {
        if (!live) return;
        if (read) return useDraft.getState().setRead(reading, read);
        const later = AGAIN[tries++];
        if (later) wait = setTimeout(look, later);
      });
    };
    let wait = setTimeout(look, SETTLED);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [reading, ready]);
}

/**
 * The timer cook mode will offer for a step, read from its words. Tap it to change it.
 * Publishing never waits for any of this.
 */
export function StepTimer({ step, name }: { step: Step; name: string }) {
  const setTiming = useDraft((d) => d.setTiming);
  const [editing, setEditing] = useState(false);
  const t = step.timing?.timing;
  // A wait nobody gave isn't there, and isn't asked about.
  if (!t?.rounds.some((r) => r.wait)) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name} timer, ${describeTiming(t)}`}
        accessibilityHint="Changes this timer"
        onPress={() => setEditing(true)}
        className="min-h-11 flex-row items-center gap-1.5">
        <Icon icon={Timer} size={16} tone="muted" />
        <Text variant="label">{describeTiming(t)}</Text>
      </Pressable>
      <Sheet open={editing} onClose={() => setEditing(false)} label="Edit timer">
        <Form
          name={name}
          timing={t}
          onSave={(next) => {
            setTiming(step.id, next);
            setEditing(false);
            if (next) return;
            haptic('warning');
            toast('Timer removed', { label: 'Undo', onPress: () => setTiming(step.id, t) });
          }}
        />
      </Sheet>
    </>
  );
}

const same = (a: Wait, b: Wait) => a.wait === b.wait && a.overnight === b.overnight;

/** Only what the button says, in its words and order. What isn't there keeps its value. */
function Form({
  name,
  timing,
  onSave,
}: {
  name: string;
  timing: Timing;
  onSave: (timing: Timing | null) => void;
}) {
  const { rounds } = timing;
  const often = comesBack(timing);
  const between = rounds[0].wait;
  const last = rounds[rounds.length - 1];
  const after = last.wait;
  // The last wait has a row of its own only when it's another one.
  const own = often && after > 0 && after !== between;
  const [verb, setVerb] = useState(timing.verb);
  const [times, setTimes] = useState(rounds.length);
  // The waits with a row: each of them, or for something done again how often, and the one after it.
  const [waits, setWaits] = useState(() =>
    (often ? [rounds[0], own ? last : { wait: 0 }] : rounds).map((r) =>
      r.wait ? waitWords(r) : '',
    ),
  );
  const [why, setWhy] = useState('');
  const change = (at: number) => (to: string) =>
    setWaits((all) => all.map((w, i) => (i === at ? to : w)));

  const save = () => {
    const read = waits.map(parseWait);
    if (read.some((r) => !r)) {
      setWhy('Write times like “45 min”, “1 h 30” or “overnight”');
      return;
    }
    // A wait you didn't change keeps how far it can stretch.
    const kept = (r: Wait, i: number) => (rounds[i] && same(rounds[i], r) ? rounds[i] : r);
    const said = (read as Wait[]).map(kept);
    const [each, final] = said;
    // Without a row, a last wait like the others follows them, and none stays none.
    const at = rounds.length - 1;
    const end = own ? kept(final, at) : after === between || times === 1 ? kept(each, at) : last;
    const again = () =>
      Array.from({ length: times }, (_, i) => (i < times - 1 ? kept(each, i) : end));
    const some = said.filter((r) => r.wait);
    onSave({
      ...timing,
      verb: verb.trim() || timing.verb,
      rounds: often ? again() : some.length ? some : [{ wait: 0 }],
    });
  };

  return (
    <View className="gap-3 pt-1">
      <View className="flex-row items-center justify-between gap-3 px-5">
        <Text variant="heading" className="shrink">
          {`${name} timer`}
        </Text>
        <Button
          label="Remove"
          accessibilityLabel="Remove timer"
          size="sm"
          variant="danger"
          onPress={() => onSave(null)}
        />
      </View>
      <View>
        <Divider />
        <Row label="What" value={verb} onChange={setVerb} max={16} />
        {often ? (
          <>
            {between ? (
              <>
                <Divider rows />
                <Row label="Every" value={waits[0]} onChange={change(0)} placeholder="None" />
              </>
            ) : null}
            <Divider rows />
            <View className="flex-row items-center gap-2 px-5 py-2">
              <Text variant="label" tone="muted" className="flex-1">
                Repeat
              </Text>
              <IconButton
                icon={Minus}
                label="Fewer times"
                variant="secondary"
                iconSize={16}
                disabled={times <= 1}
                onPress={() => setTimes(Math.max(1, times - 1))}
              />
              <Text className="min-w-16 text-center">
                {times === 1 ? 'Once' : `${times} times`}
              </Text>
              <IconButton
                icon={Plus}
                label="More times"
                variant="secondary"
                iconSize={16}
                disabled={times >= 20}
                onPress={() => setTimes(Math.min(20, times + 1))}
              />
            </View>
            {own ? (
              <>
                <Divider rows />
                <Row label="Then" value={waits[1]} onChange={change(1)} placeholder="None" />
              </>
            ) : null}
          </>
        ) : (
          waits.map((wait, i) => (
            <View key={i}>
              <Divider rows />
              <Row
                label={i ? 'Then' : 'How long'}
                value={wait}
                onChange={change(i)}
                placeholder="None"
              />
            </View>
          ))
        )}
        <Divider />
      </View>
      {why ? (
        <Text variant="label" tone="muted" className="px-5">
          {why}
        </Text>
      ) : null}
      <View className="px-5 pt-2">
        <Button label="Save" size="lg" onPress={save} />
      </View>
    </View>
  );
}

function Row({
  label,
  value,
  onChange,
  placeholder,
  max = 20,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  max?: number;
}) {
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  return (
    <View className="flex-row items-center gap-3 px-5">
      <Text variant="label" tone="muted" className="flex-1">
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={subtle}
        maxLength={max}
        returnKeyType="done"
        accessibilityLabel={label}
        className="min-h-12 w-40 text-right font-body text-field text-text"
      />
    </View>
  );
}
