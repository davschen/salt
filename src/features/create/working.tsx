import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import type { Step } from '@/lib/steps';
import { Swap, Text } from '@/ui';

import { useDraft } from './draft-store';
import type { SmallFrame } from './read-frames';

const PHASE = {
  listening: 'Listening to your video',
  watching: 'Watching for steps',
};
/** Longer than this and it says so. */
const LONG = 15_000;
/** The least width of a picture on the strip. */
const LEAST = 8;

/**
 * What Salt is doing right now, all of it real: the video's pictures landing on a strip as the
 * phone reads them, a few of the words it heard, then each step as it's written.
 */
export function Working({ steps }: { steps: Step[] }) {
  const { phase, said, seen, clip } = useDraft();
  const [long, setLong] = useState(false);
  const [line, setLine] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setLong(true), LONG);
    return () => clearTimeout(id);
  }, []);
  // One thing it heard after another, once each.
  const quoting = phase !== 'writing' && line < said.length;
  useEffect(() => {
    if (!quoting) return;
    const id = setTimeout(() => setLine(line + 1), 1300);
    return () => clearTimeout(id);
  }, [quoting, line]);
  const written = steps.length;
  const status = phase === 'writing' ? `Writing step ${written + 1}` : PHASE[phase];
  // What passes by: what it heard, then each step it has written.
  const things = [...said.map((t) => `“${t}”`), '', ...steps.map((s) => s.text)];
  const shown = phase === 'writing' ? said.length + written : Math.min(line, said.length);

  return (
    <View>
      <Strip frames={seen} duration={clip?.duration ?? 0} />
      <View className="gap-1 px-5 pt-3.5">
        <Text variant="label">{status}</Text>
        <View className="h-12">
          <Swap
            value={shown}
            render={(n) => (
              <Text tone="muted" numberOfLines={2}>
                {things[n] ?? ''}
              </Text>
            )}
          />
        </View>
        {long ? (
          <Text variant="caption" tone="subtle">
            Still going. Longer videos take a bit more time.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** The video's pictures side by side, as they come. */
function Strip({ frames, duration }: { frames: SmallFrame[]; duration: number }) {
  const { width } = useWindowDimensions();
  const total = Math.max(1, Math.ceil(duration));
  // As many as fit: a long video shows every second or third.
  const every = Math.ceil((LEAST * total) / width);
  const shown = frames.filter((_, i) => i % every === 0);
  const each = width / Math.ceil(total / every);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="h-12 flex-row overflow-hidden bg-secondary">
      {shown.map((f) => (
        <Image
          key={f.time}
          source={{ uri: `data:image/jpeg;base64,${f.jpeg}` }}
          contentFit="cover"
          transition={150}
          accessible={false}
          style={{ width: each, height: '100%' }}
        />
      ))}
    </View>
  );
}
