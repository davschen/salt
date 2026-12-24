import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Moving, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { timecode } from '@/lib/chapters';
import { useNativeHeader } from '@/lib/native-header';
import { useClip } from '@/lib/use-clip';
import { Button, haptic, Skeleton, Text, Thumb, Toggle, Video } from '@/ui';

import { useDraft } from './draft-store';
import { useThumbnail } from './thumbnail';
import { usePictures, type Picture } from './use-pictures';

/** Salt's picks across the width, and the pictures the strip is made of. */
const [PICKS, FILM] = [4, 6];
/** Between two picks, and round the page. */
const [GAP, SIDE] = [8, 20];
/** How much finer than the strip the picture in the frame follows, when there are none yet. */
const FINER = 4;
/** What the page needs besides the big picture and the row of small ones: the header (44), the row, and the button. */
const REST = 44 + 16 + 56 + 32 + 24 + 82;
/** Never the very end, where a video may have nothing left to show. */
const END = 0.15;
const NUDGE = 0.5;

/**
 * The recipe's picture everywhere: one of Salt's picks, or any moment of the video. The big one is cut
 * as Home cuts it (4:5), so what gets lost is plain to see.
 */
export function ThumbnailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const header = useNativeHeader();
  const { width, height } = useWindowDimensions();
  const video = useDraft((d) => d.clip);
  const { at: now, mine, picks, choosing, choose } = useThumbnail();
  const duration = video?.duration ?? 0;
  /** Salt's picks, or the strip. It opens the way you left it for this recipe. */
  const [wanted, setSuggested] = useState(!mine);
  const offers = choosing || picks.length > 0;
  const suggested = wanted && offers;
  const [pick, setPick] = useState<number | null>(mine ? null : (now ?? null));
  const [own, setOwn] = useState<number | null>(mine ? (now ?? null) : null);
  // The pick you had, while it's still one of them; else the best.
  const picked = pick !== null && picks.includes(pick) ? pick : picks[0];
  const at = (suggested ? picked : own) ?? now ?? duration / 2;
  const clip = useClip(video, { start: at, muted: true });

  const wide = (width - 2 * SIDE - (PICKS - 1) * GAP) / PICKS;
  const high = wide * 1.25;
  // As large as the phone has room for.
  const room = height - insets.top - insets.bottom - REST - high;
  const big = Math.min(320, width - 2 * SIDE, room * 0.8);

  const film = Array.from({ length: FILM * FINER }, (_, i) => {
    const t = ((i + 0.5) / (FILM * FINER)) * duration;
    return Number(t.toFixed(2));
  });
  const pictureAt = usePictures([...picks, ...film]);
  /** The nearest picture there is, for a moment nobody asked for. */
  const near = (t: number) =>
    pictureAt(t) ??
    pictureAt(film.reduce((best, f) => (Math.abs(f - t) < Math.abs(best - t) ? f : best), film[0]));

  // Salt's come in while you're looking: the big one follows.
  const { seek } = clip;
  const shown = useRef(at);
  useEffect(() => {
    if (!clip.scrubbing && Math.abs(shown.current - at) > 0.01) {
      shown.current = at;
      seek(at);
    }
  }, [at, clip.scrubbing, seek]);

  const turn = useSharedValue(suggested ? 1 : 0);
  useEffect(() => {
    turn.set(withTiming(suggested ? 1 : 0, { duration: 200 }));
  }, [suggested, turn]);
  const on = useAnimatedStyle(() => ({ opacity: turn.get() }));
  const off = useAnimatedStyle(() => ({ opacity: 1 - turn.get() }));
  if (!video) return null;

  /** The one of the two you don't see isn't there. */
  const there = (is: boolean) => ({
    pointerEvents: is ? ('auto' as const) : ('none' as const),
    accessibilityElementsHidden: !is,
    importantForAccessibility: is ? ('auto' as const) : ('no-hide-descendants' as const),
  });
  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          ...header,
          headerTitleAlign: 'center',
          headerTitle: () => (
            <Text variant="label" accessibilityRole="header">
              Thumbnail
            </Text>
          ),
        }}
      />
      <View className="flex-1 items-center pt-2">
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`The thumbnail, at ${timecode(at)}`}
          className="overflow-hidden rounded-lg bg-secondary"
          style={{ width: big, height: big * 1.25 }}>
          <Video player={clip.player} poster={near(at)?.uri} />
        </View>
        {offers ? (
          <View className="mx-5 mt-4 min-h-14 flex-row items-center gap-3 self-stretch border-y border-background-subtle">
            <Text className="flex-1">Use suggested thumbnail</Text>
            <Toggle
              label="Use suggested thumbnail"
              value={suggested}
              onChange={(to) => {
                // The strip starts at the moment you were on; Salt's go back to the pick you had.
                if (!to) setOwn(at);
                setSuggested(to);
              }}
            />
          </View>
        ) : null}
        <View className="mt-4 self-stretch" style={{ height: high }}>
          <Moving.View
            {...there(suggested)}
            accessibilityRole="radiogroup"
            className="absolute inset-0 flex-row px-5"
            style={[{ gap: GAP }, on]}>
            {picks.length
              ? picks.slice(0, PICKS).map((t, i) => (
                  <Pressable
                    key={t}
                    accessibilityRole="radio"
                    accessibilityLabel={`Suggestion ${i + 1}, at ${timecode(t)}`}
                    accessibilityState={{ checked: t === picked }}
                    onPress={() => {
                      haptic('select');
                      setPick(t);
                    }}
                    style={{ width: wide, height: high }}>
                    <Small picture={pictureAt(t)} />
                    {t === picked ? (
                      <View className="absolute -inset-1 rounded-lg border-2 border-action" />
                    ) : null}
                  </Pressable>
                ))
              : choosing
                ? Array.from({ length: PICKS }, (_, i) => (
                    <View key={i} style={{ width: wide, height: high }}>
                      <Skeleton className="flex-1 rounded-md" />
                    </View>
                  ))
                : null}
          </Moving.View>
          <Moving.View {...there(!suggested)} className="absolute inset-0 px-5" style={off}>
            <Film
              width={width - 2 * SIDE}
              frame={wide}
              duration={duration}
              at={at}
              pictures={film.filter((_, i) => i % FINER === FINER / 2).map(pictureAt)}
              picture={near(at)}
              onGrab={clip.scrub.start}
              onMove={(t) => {
                setOwn(t);
                shown.current = t;
                clip.scrub.to(t);
              }}
              onDrop={clip.scrub.end}
              onNudge={setOwn}
            />
          </Moving.View>
        </View>
      </View>
      <View
        className="border-t border-background-subtle px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}>
        <Button
          size="lg"
          label="Use this one"
          haptic="commit"
          disabled={suggested && !picks.length}
          onPressDisabled={() => haptic('warning')}
          onPress={() => {
            choose(at, !suggested);
            router.back();
          }}
        />
      </View>
    </View>
  );
}

const Small = ({ picture }: { picture?: Picture }) => (
  <View className="flex-1 overflow-hidden rounded-md bg-secondary">
    <Thumb poster={picture?.uri} cacheKey={picture?.name} keep={false} iconSize={16} />
  </View>
);

/** The whole video as a strip, with a frame to drag along it. */
function Film({
  width,
  frame,
  duration,
  at,
  pictures,
  picture,
  onGrab,
  onMove,
  onDrop,
  onNudge,
}: {
  width: number;
  /** The frame's width: as big as one of Salt's picks. */
  frame: number;
  duration: number;
  at: number;
  pictures: (Picture | undefined)[];
  /** What's in the frame. */
  picture?: Picture;
  onGrab: () => void;
  onMove: (time: number) => void;
  onDrop: (time: number) => void;
  /** Straight to a moment: a tap, or a little further with VoiceOver. */
  onNudge: (time: number) => void;
}) {
  const last = Math.max(0, duration - END);
  const within = (t: number) => Math.max(0, Math.min(last, t));
  const track = Math.max(1, width - frame);
  const x = last ? (within(at) / last) * track : 0;
  /** To a tenth of a second. */
  const timeAt = (left: number) => Math.round(within((left / track) * last) * 10) / 10;
  /** Where the frame was picked up. */
  const [held, setHeld] = useState<number | null>(null);
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(2)
    .onStart((e) => {
      const down = e.x - e.translationX;
      // Beside the frame, it comes to the finger.
      const inside = down >= x && down <= x + frame;
      const from = inside ? x : down - frame / 2;
      haptic('select');
      setHeld(from);
      onGrab();
      if (!inside) onMove(timeAt(from));
    })
    .onUpdate((e) => {
      if (held !== null) onMove(timeAt(held + e.translationX));
    })
    .onFinalize(() => {
      if (held !== null) onDrop(at);
      setHeld(null);
    });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e, ok) => {
      if (!ok) return;
      haptic('select');
      onNudge(timeAt(e.x - frame / 2));
    });

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <View className="flex-1">
        <View pointerEvents="none" className="flex-1 flex-row overflow-hidden rounded-md">
          {pictures.map((p, i) => (
            <View key={i} className="flex-1 bg-secondary">
              <Thumb poster={p?.uri} cacheKey={p?.name} keep={false} iconSize={16} />
            </View>
          ))}
        </View>
        <View
          accessible
          accessibilityRole="adjustable"
          pointerEvents="none"
          accessibilityLabel="Moment"
          accessibilityValue={{ text: timecode(at) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) =>
            onNudge(within(at + (nativeEvent.actionName === 'increment' ? NUDGE : -NUDGE)))
          }
          className="absolute -inset-y-0.75 overflow-hidden rounded-lg border-3 border-action bg-background"
          style={{ left: x, width: frame }}>
          <Thumb poster={picture?.uri} cacheKey={picture?.name} keep={false} iconSize={16} />
        </View>
      </View>
    </GestureDetector>
  );
}
