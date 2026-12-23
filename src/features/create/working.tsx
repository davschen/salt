import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { waiting } from '@/lib/steps';
import { Swap, Text } from '@/ui';

import { useDraft } from './draft-store';

/** Longer than this and it says so. */
const LONG = 15_000;
/** The most pictures the strip has room for. */
const MOST = 40;

/**
 * On the video, what Salt is doing right now, all of it real: a few of the words it heard and the
 * pictures the phone has read so far; then which step it's writing; at last, what to do next.
 */
export function Working({ steps }: { steps: number }) {
  const { auto, asked, phase, said, matching, pasted, written, steps: all } = useDraft();
  const working = matching || auto === 'waiting' || auto === 'working';
  const [long, setLong] = useState(false);
  const [line, setLine] = useState(0);
  // Counted from when you started waiting.
  const waitingFor = asked && working;
  useEffect(() => {
    if (!waitingFor) return;
    const id = setTimeout(() => setLong(true), LONG);
    return () => {
      clearTimeout(id);
      setLong(false);
    };
  }, [waitingFor]);
  // One thing it heard after another, once each.
  const quoting = working && phase !== 'writing' && line < said.length;
  useEffect(() => {
    if (!quoting) return;
    const id = setTimeout(() => setLine(line + 1), 1300);
    return () => clearTimeout(id);
  }, [quoting, line]);

  const left = waiting(all).length;
  const [now, more] = !working
    ? asked
      ? [ready(steps), pasted ? 'Amounts are from your recipe' : 'Check the amounts']
      : auto === 'failed'
        ? ['', '']
        : ['Salt has watched your video', 'Paste your recipe, or skip']
    : matching || (asked && written.length && phase !== 'writing')
      ? ['Matching your recipe to the video', '']
      : phase === 'writing'
        ? [
            written.length
              ? `Writing step ${Math.min(steps + 1, steps + left)} of ${steps + left}`
              : `Writing step ${steps + 1}`,
            '',
          ]
        : [phase === 'listening' ? 'Listening to your video' : 'Watching for steps', null];
  return (
    <View className="gap-0.5 px-4 pt-11 pb-3.5">
      <Text variant="label">{now}</Text>
      {long && waitingFor ? (
        <Text variant="label" tone="muted">
          Still going. Longer videos take a bit more time.
        </Text>
      ) : more === null ? (
        <View className="h-4.5">
          <Swap
            value={Math.min(line, said.length)}
            render={(n) => (
              <Text variant="label" tone="muted" numberOfLines={1}>
                {said[n] ? `“${said[n]}”` : ''}
              </Text>
            )}
          />
        </View>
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
