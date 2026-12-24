import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { View, type HostInstance } from 'react-native';

import { clock } from '@/lib/timers';
import { Text } from '@/ui';

/**
 * As much room to the letters above as beside them (a line has about 4 of its own over its capitals), and a little
 * more below (owner, 2026-12-24).
 */
const Room = ({ children }: { children: ReactNode }) => (
  <View className="gap-0.5 px-2.5 pt-1.5 pb-2.5">{children}</View>
);

/** Under a planned recipe's picture: its title, as tall as that is. */
export const EntryWords = Room;

/** A later day's recipe to start on this one: "Start Peking duck, by 10:15 PM". */
export const PrepWords = ({ title, at }: { title: string; at: number }) => (
  <Room>
    <Text variant="label" numberOfLines={3}>
      {`Start ${title}`}
    </Text>
    <Text variant="caption" className="tabular-nums">
      {`by ${clock(at)}`}
    </Text>
  </Room>
);

/** One line of title, until it's measured. */
const ONE_LINE = 34;
export type Words = { title: string; width: number; at?: number };
const keyOf = ({ title, width, at }: Words) => `${title}|${width}|${at === undefined ? '' : 'by'}`;

/**
 * How tall the words of each card are, before any of them is drawn, so that a week opens at its height: they're laid
 * out once more, unseen (`measurer`, anywhere on the page), and read before the phone shows anything.
 */
export function useWordHeights(all: Words[]) {
  const [heights, setHeights] = useState<Record<string, number>>({});
  const views = useRef(new Map<string, HostInstance>());
  const each = [...new Map(all.map((w) => [keyOf(w), w])).entries()];
  const keys = each.map(([key]) => key).join('\n');
  useLayoutEffect(() => {
    const read: Record<string, number> = {};
    for (const [key, view] of views.current)
      read[key] = view.getBoundingClientRect?.().height || ONE_LINE;
    // Measured and drawn again before anything shows: that's what this is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHeights(read);
  }, [keys]);
  const measurer = (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      className="absolute opacity-0">
      {each.map(([key, { title, width, at }]) => (
        <View
          key={key}
          collapsable={false}
          style={{ width }}
          ref={(view) => {
            if (view) views.current.set(key, view);
            else views.current.delete(key);
          }}>
          {at === undefined ? (
            <EntryWords>
              <Text variant="label" numberOfLines={3}>
                {title}
              </Text>
            </EntryWords>
          ) : (
            <PrepWords title={title} at={at} />
          )}
        </View>
      ))}
    </View>
  );
  return { measurer, heightOf: (words: Words) => heights[keyOf(words)] ?? ONE_LINE };
}
