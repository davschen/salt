import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View, type LayoutRectangle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Text, useReducedMotion } from '@/ui';

/** Lines shown while it's closed. */
const LINES = 2;
/** Each word takes this long, the next starting this much later, and all of them this long at most. */
const WORD = 200;
const NEXT = 25;
const MOST = 600;
/** What's above moves a little ahead of the words. */
const GLIDE = 260;
/** Closing, the extra words go together. */
const GONE = 120;
const BLUR = 4;
const BLURS = Platform.OS !== 'web';

/** Which words show while it's closed, and where the "…" goes after them. Null when it all fits. */
export function closedAt(words: LayoutRectangle[], room: number, dots: number) {
  const line = words[0]?.height ?? 0;
  const third = words.findIndex((w) => w.y >= words[0].y + line * LINES - 1);
  if (third < 0) return null;
  // The last whole word that leaves room for it.
  let last = third - 1;
  while (
    last > 0 &&
    words[last].x + words[last].width + dots > room &&
    words[last - 1].y === words[last].y
  )
    last--;
  return { shown: last + 1, x: words[last].x + words[last].width, y: words[last].y };
}

/**
 * A step's words: two lines with a "…", or all of them. Opening, the rest writes itself in from
 * there, word by word, as what's above glides up; closing, it fades as that glides back. The whole
 * text is always laid out and only its box opens and closes, so the words you were reading never
 * move. Runs on the UI thread. What reads the screen aloud gets it as one text, from its parent.
 */
export function StepWords({ text, open }: { text: string; open: boolean }) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const [boxes, setBoxes] = useState<Record<number, LayoutRectangle>>({});
  const [room, setRoom] = useState(0);
  const [dots, setDots] = useState(0);
  const measured = room > 0 && dots > 0 && words.every((_, i) => boxes[i]);
  const cut = measured
    ? closedAt(
        words.map((_, i) => boxes[i]),
        room,
        dots,
      )
    : null;
  const line = boxes[0]?.height ?? 0;
  const last = boxes[words.length - 1];
  const full = last ? last.y + last.height : 0;
  const rest = cut ? words.length - cut.shown : 0;
  const total = Math.min(MOST, WORD + NEXT * Math.max(0, rest - 1));

  const still = useReducedMotion();
  // Mounted open (the next step while it's open), it's all there at once.
  /** The writing, 0 to 1 over `total`. */
  const written = useSharedValue(open ? 1 : 0);
  /** All the extra words together, for closing. */
  const all = useSharedValue(open ? 1 : 0);
  const box = useSharedValue(open ? 1 : 0);
  const was = useRef(open);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    const glide = { duration: still ? 0 : GLIDE, easing: Easing.out(Easing.cubic) };
    box.set(withTiming(open ? 1 : 0, glide));
    if (!open) return all.set(withTiming(0, { duration: GONE }));
    // Turned round halfway, it goes on from where it was; else from the first word.
    if (all.get() <= 0.01) {
      written.set(still ? 1 : 0);
      all.set(still ? 0 : 1);
    }
    all.set(withTiming(1, { duration: still ? WORD : GONE }));
    written.set(withTiming(1, { duration: total * (1 - written.get()), easing: Easing.linear }));
  }, [open, still, total, all, box, written]);

  const height = useAnimatedStyle(() => ({
    height: line * LINES + (full - line * LINES) * box.get(),
  }));
  const ellipsis = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, box.get() * 2) }));

  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      {/* Until its words are measured, and where they never are. */}
      {measured ? null : (
        <Text variant="subheading" numberOfLines={open ? undefined : LINES}>
          {text}
        </Text>
      )}
      <Animated.View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        style={[
          measured ? { overflow: 'hidden' } : { position: 'absolute', opacity: 0, width: '100%' },
          cut ? height : null,
        ]}>
        {/* Wider by a space, which every word brings along: at the end of a line it needs no room. */}
        <View className="flex-row flex-wrap" style={{ marginRight: -SPACE }}>
          {words.map((word, i) => (
            <Word
              key={`${i} ${word}`}
              word={word}
              at={cut && i >= cut.shown ? i - cut.shown : null}
              step={rest > 1 ? (total - WORD) / (rest - 1) : 0}
              total={total}
              written={written}
              all={all}
              onLayout={(l) => setBoxes((b) => ({ ...b, [i]: l }))}
            />
          ))}
        </View>
        <Animated.View
          pointerEvents="none"
          onLayout={(e) => setDots(e.nativeEvent.layout.width)}
          style={[
            { position: 'absolute', left: cut ? cut.x - SPACE : 0, top: cut?.y ?? 0 },
            ellipsis,
          ]}>
          {/* Unseen when it all fits, but still there: gone, it would measure 0, and the words would
              be measured again, over and over (they shook on the owner's phone, 2026-12-23). */}
          <View style={{ opacity: cut ? 1 : 0 }}>
            <Text variant="subheading">…</Text>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** About a space at this size, which the "…" doesn't leave. */
const SPACE = 4;

function Word({
  word,
  at,
  step,
  total,
  written,
  all,
  onLayout,
}: {
  word: string;
  /** Its place among the words that write themselves in; null for one that's always there. */
  at: number | null;
  step: number;
  total: number;
  written: SharedValue<number>;
  all: SharedValue<number>;
  onLayout: (box: LayoutRectangle) => void;
}) {
  const style = useAnimatedStyle(() => {
    if (at === null) return { opacity: 1 };
    const here = Math.max(0, Math.min(1, (written.get() * total - at * step) / WORD));
    return {
      opacity: here * all.get(),
      ...(BLURS ? { filter: [{ blur: (1 - here) * BLUR }] } : {}),
    };
  });
  return (
    <Animated.View style={style} onLayout={(e) => onLayout(e.nativeEvent.layout)}>
      <Text variant="subheading">{`${word}\u00a0`}</Text>
    </Animated.View>
  );
}
