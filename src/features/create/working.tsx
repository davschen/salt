import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useOnline } from '@/data';
import type { Weak } from '@/lib/weak-line';
import { Text } from '@/ui';

import { useDraft } from './draft-store';

/** Longer than this and it says so. */
const LONG = 15_000;
/** The most pictures the strip has room for. */
const MOST = 40;

/**
 * On the video, what Salt is doing right now, all of it real: a few of the words it heard and the
 * pictures the phone has read so far; then which step it's writing; at last, what to do next.
 */
export function Working({ steps, weak }: { steps: number; weak: Weak }) {
  const { auto, asked, phase, said, matching, pasted, written } = useDraft();
  const working = matching || auto === 'waiting' || auto === 'working';
  const [long, setLong] = useState(false);
  const [line, setLine] = useState(0);
  // Counted from when you started waiting.
  // It waits, and goes on by itself.
  const offline = useOnline((s) => s.offline) && auto === 'working';
  const waitingFor = asked && working && !offline;
  useEffect(() => {
    if (!waitingFor) return;
    const id = setTimeout(() => setLong(true), LONG);
    return () => {
      clearTimeout(id);
      setLong(false);
    };
  }, [waitingFor]);
  // One thing it heard after another, once each.
  const quoting = working && !offline && phase !== 'writing' && line < said.length;
  useEffect(() => {
    if (!quoting) return;
    const id = setTimeout(() => setLine(line + 1), 1300);
    return () => clearTimeout(id);
  }, [quoting, line]);

  const [now, more] = offline
    ? ['You’re offline', 'Salt starts when you’re back']
    : !working
      ? asked
        ? [ready(steps), pasted ? 'Amounts are from your recipe' : 'Check the amounts']
        : auto === 'failed'
          ? ['', '']
          : ['Salt has watched your video', 'Paste your recipe, or skip']
      : matching || (asked && written.length && phase !== 'writing')
        ? ['Matching your recipe to the video', '']
        : phase === 'writing'
          ? [`Writing step ${steps + 1}`, '']
          : [phase === 'listening' ? 'Listening to your video' : 'Watching for steps', null];
  return (
    <View className="gap-0.5 px-4 pt-11 pb-3.5">
      <Text variant="label">{now}</Text>
      {weak && !offline && (working || auto === 'failed') ? (
        <Text variant="label" tone="muted" className="tabular-nums">
          {weak.line}
        </Text>
      ) : long && waitingFor ? (
        <Text variant="label" tone="muted">
          Still going. Longer videos take a bit more time.
        </Text>
      ) : more === null ? (
        <Text variant="label" tone="muted" numberOfLines={1}>
          {said[line] ? `“${said[line]}”` : ' '}
        </Text>
      ) : (
        <Text variant="label" tone="muted">
          {more}
        </Text>
      )}
      {asked ? null : <Strip />}
    </View>
  );
}

export const ready = (steps: number) => `${steps === 1 ? '1 step' : `${steps} steps`} ready`;

/** The video's pictures side by side, as they come. */
function Strip() {
  const { seen, clip } = useDraft();
  const total = Math.max(1, Math.ceil(clip?.duration ?? 0));
  // As many as fit: a long video shows every second or third.
  const every = Math.ceil(total / MOST);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="mt-2 h-6.5 flex-row overflow-hidden rounded-sm">
      {seen
        .filter((_, i) => i % every === 0)
        .map((f) => (
          <Image
            key={f.time}
            source={{ uri: `data:image/jpeg;base64,${f.jpeg}` }}
            contentFit="cover"
            transition={150}
            accessible={false}
            style={{ width: `${100 / Math.ceil(total / every)}%`, height: '100%' }}
          />
        ))}
    </View>
  );
}
