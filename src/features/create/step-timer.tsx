import { Minus, Plus, Timer } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { readTiming, type Timing } from '@/data';
import type { Chapter } from '@/lib/chapters';
import { wordsOf, type Step } from '@/lib/steps';
import { askWait, describeTiming, duration, parseDuration, repeats } from '@/lib/timing';
import { Button, ConfirmButton, Divider, haptic, Icon, IconButton, Sheet, Text } from '@/ui';

import { useDraft } from './draft-store';
import { Chips } from './ingredient-row';

/** How long after your last change the steps' timing is read again. */
const SETTLED = 900;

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
    const wait = setTimeout(() => {
      const { title } = useDraft.getState();
      void readTiming(title, JSON.parse(reading) as string[]).then((read) => {
        if (live) useDraft.getState().setRead(reading, read);
      });
    }, SETTLED);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [reading, ready]);
}

/**
 * The timer cook mode will offer for a step, read from its words. Tap it to change it; what the
 * words leave out is asked right there. Publishing never waits for any of this.
 */
export function StepTimer({ step, name }: { step: Step; name: string }) {
  const setTiming = useDraft((d) => d.setTiming);
  const [editing, setEditing] = useState(false);
  const t = step.timing?.timing;
  if (!t?.rounds.length) return null;
  // Answered "No wait": nothing left to ask.
  const question = step.timing?.mine ? null : askWait(t);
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
      {question ? (
        <View className="gap-2 pb-2.5">
          <Text variant="label">{question}</Text>
          <Chips>
            {[...new Set([t.rounds[0].wait || 1800, 3600, 0])].map((wait) => (
              <Button
                key={wait}
                size="sm"
                variant="secondary"
                label={wait ? duration(wait) : 'No wait'}
                onPress={() =>
                  setTiming(step.id, {
                    ...t,
                    rounds: t.rounds.map((r) => (r.wait ? r : { wait })),
                  })
                }
              />
            ))}
            <Button size="sm" variant="secondary" label="Other" onPress={() => setEditing(true)} />
          </Chips>
        </View>
      ) : null}
      <Sheet open={editing} onClose={() => setEditing(false)} label="Edit timer">
        <Form
          name={name}
          timing={t}
          onSave={(next) => {
            setTiming(step.id, next);
            setEditing(false);
          }}
        />
      </Sheet>
    </>
  );
}

/** One step's timing: how many times, the waits, the work, and what the timer says. */
function Form({
  name,
  timing,
  onSave,
}: {
  name: string;
  timing: Timing;
  onSave: (timing: Timing | null) => void;
}) {
  const said = (seconds: number) => (seconds ? duration(seconds) : '');
  const { rounds } = timing;
  const [verb, setVerb] = useState(timing.verb);
  const [label, setLabel] = useState(timing.label);
  const [times, setTimes] = useState(repeats(timing));
  const [wait, setWait] = useState(said(rounds[0]?.wait ?? 0));
  const [last, setLast] = useState(said(rounds[rounds.length - 1]?.wait ?? 0));
  const [work, setWork] = useState(said(timing.handsOn));
  const [why, setWhy] = useState('');

  const save = () => {
    const [each, final, hands] = [wait, times > 1 ? last : wait, work].map((t) =>
      t.trim() ? parseDuration(t) : 0,
    );
    if (each === null || final === null || hands === null) {
      setWhy('Write times like “45 min” or “1 h 30”');
      return;
    }
    // A wait you didn't change keeps how far it can stretch.
    const round = (seconds: number, i: number) =>
      rounds[i]?.wait === seconds ? rounds[i] : { wait: seconds };
    onSave({
      ...timing,
      verb: verb.trim() || timing.verb,
      label: label.trim() || timing.label,
      handsOn: hands,
      rounds: Array.from({ length: times }, (_, i) => round(i === times - 1 ? final : each, i)),
    });
  };

  return (
    <View className="gap-3 pt-1">
      <Text variant="heading" className="px-5">
        {`${name} timer`}
      </Text>
      <View>
        <Row label="What you do" value={verb} onChange={setVerb} max={16} />
        <Row label="Name on the timer" value={label} onChange={setLabel} max={24} />
        <Divider />
        <View className="flex-row items-center gap-3 px-5 py-3">
          <Text variant="label" tone="muted" className="flex-1">
            How many times
          </Text>
          <IconButton
            icon={Minus}
            label="Fewer times"
            variant="secondary"
            iconSize={16}
            disabled={times <= 1}
            onPress={() => setTimes(Math.max(1, times - 1))}
          />
          <Text variant="body-strong" className="w-6 text-center">
            {times}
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
        <Row
          label={times > 1 ? 'Wait between' : 'Wait'}
          value={wait}
          onChange={setWait}
          placeholder="None"
        />
        {times > 1 ? (
          <Row label="Wait after the last" value={last} onChange={setLast} placeholder="None" />
        ) : null}
        <Row
          label={times > 1 ? 'Work each time' : 'Work'}
          value={work}
          onChange={setWork}
          placeholder="None"
        />
        <Divider />
      </View>
      {why ? (
        <Text variant="label" tone="muted" className="px-5">
          {why}
        </Text>
      ) : null}
      <View className="gap-2.5 px-5 pt-2">
        <Button label="Save" size="lg" onPress={save} />
        <ConfirmButton
          label="No timer for this step"
          confirmLabel="Tap again to remove the timer"
          size="lg"
          variant="danger"
          onConfirm={() => {
            haptic('warning');
            onSave(null);
          }}
        />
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
    <>
      <Divider />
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
          className="min-h-12 w-40 text-right font-body text-body text-text"
        />
      </View>
    </>
  );
}
