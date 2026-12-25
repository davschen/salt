import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MIN_CHAPTER, timecode } from '@/lib/chapters';
import { chaptersOf } from '@/lib/steps';
import { useClip } from '@/lib/use-clip';
import { BarFade, Button, ChapterBar, haptic, OnVideo, PlayBadge, Text, toast, Video } from '@/ui';

import { CLOSE, cutNear } from './cut-near';
import { CutStrip } from './cut-strip';
import { useDraft } from './draft-store';
import { splitStep } from './rework';
import { useCuts } from './use-cuts';

/** From the status bar to the video: the native header (44) and some air. */
const HEADER = 56;

/**
 * One step of a new recipe, on a loop. From here you move where it starts, on a strip of only the
 * step before and this one, or split it in two at a moment you pick.
 */
export function StepScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, split } = useLocalSearchParams<{ id: string; split?: string }>();
  const { clip: video, steps, intro, move } = useDraft();
  const list = chaptersOf(steps, video?.duration ?? 0, intro);
  const index = list.findIndex((c) => c.key === id);
  const part = list[index];
  const before = list[index - 1];
  const [doing, setDoing] = useState<'watching' | 'adjusting' | 'splitting'>(
    split ? 'splitting' : 'watching',
  );
  /** Where the bar is: nothing changes before you say so. */
  const [bar, setBar] = useState(part ? (part.start + part.end) / 2 : 0);
  /** Where it plays from, once the bar is let go. */
  const [from, setFrom] = useState<number | null>(split ? bar : null);
  const [held, setHeld] = useState(false);
  /** Looking for the exact cut near where the bar was let go; `settled` is the last one found. */
  const looking = useRef<Promise<number | null>>(undefined);
  const settled = useRef<number>(undefined);
  const start = part?.start ?? 0;
  /** Known before you drag: then the bar sticks to them, and nothing moves once it's let go. */
  const cuts = useCuts((split ? part : (before ?? part))?.start ?? 0, part?.end ?? 0);
  const clip = useClip(video, {
    autoplay: true,
    start: from ?? start,
    range: held ? undefined : [from ?? start, part?.end ?? 1],
  });
  if (!video || !part) return null;

  const watch = () => {
    looking.current = undefined;
    settled.current = undefined;
    setDoing('watching');
    setFrom(null);
  };
  const range = () => {
    const first = doing === 'splitting' ? part.start : before.start;
    return [first + MIN_CHAPTER, part.end - MIN_CHAPTER];
  };
  /** Lets go of the bar: it plays from there, and settles on the cut if there's one close by. */
  const drop = (at: number) => {
    setFrom(at);
    setHeld(false);
    clip.play();
    looking.current = undefined;
    // Moved off the cut it had settled on: then that's where you want it.
    if (cuts || !video.uri || Math.abs((settled.current ?? -CLOSE * 2) - at) <= CLOSE) return;
    const [least, most] = range();
    const search = cutNear(video.uri, at, video.duration).then((cut) =>
      cut === null || cut < least || cut > most ? null : cut,
    );
    looking.current = search;
    void search.then((cut) => {
      // Picked up again, or gone, meanwhile.
      if (cut === null || looking.current !== search) return;
      settled.current = cut;
      setBar(cut);
      setFrom(cut);
      if (cut !== at) haptic('tap');
    });
  };
  const done = () => {
    if (doing === 'splitting') {
      const undo = splitStep(part.key, bar, part.end);
      router.back();
      return toast('Split in two', { label: 'Undo', onPress: undo });
    }
    move(part.key, bar);
    // Said Done before it settled: it still does.
    const search = looking.current;
    looking.current = undefined;
    void search?.then((cut) => {
      const now = useDraft.getState().steps.find((s) => s.id === part.key);
      if (cut !== null && now?.start === bar) move(part.key, cut);
    });
    watch();
    toast(`${part.name} now starts at ${timecode(bar)}`);
  };
  const next = part.name === 'Intro' ? 'Step 1' : 'New step';
  /** Brings up the strip, with the bar here. */
  const change = (to: 'adjusting' | 'splitting', at: number) => {
    setBar(at);
    setFrom(at);
    setDoing(to);
  };
  // Too short to be two.
  const splits = part.end - part.start >= 2 * MIN_CHAPTER;
  const tooShort = () => toast('This is too short to split');

  return (
    <OnVideo>
      <View className="flex-1 bg-background">
        <Stack.Screen
          options={{
            headerTitle: () => (
              <OnVideo>
                <Text variant="label" accessibilityRole="header">
                  {doing === 'splitting'
                    ? `Split ${part.name === 'Intro' ? 'the intro' : part.name.toLowerCase()}`
                    : doing === 'adjusting'
                      ? `When does ${part.name.toLowerCase()} start?`
                      : part.name}
                </Text>
              </OnVideo>
            ),
          }}
        />
        <View className="mx-5 flex-1" style={{ marginTop: insets.top + HEADER }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Play or pause"
            onPress={clip.toggle}
            className="flex-1 overflow-hidden rounded-lg">
            <Video player={clip.player} />
            <BarFade />
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <PlayBadge visible={clip.paused && !held && !clip.scrubbing} />
            </View>
            {held ? (
              <View className="absolute inset-x-0 bottom-10 items-center">
                <View className="rounded-full bg-scrim/60 px-3 py-1.5">
                  <Text variant="label" className="tabular-nums">
                    {`${timecode(bar)}.${Math.floor((bar % 1) * 10)}`}
                  </Text>
                </View>
              </View>
            ) : null}
          </Pressable>
          {/* Every step, this one filling as it plays: as in cook mode. Dragging it looks around in
              the step; the strip below is for where it starts. */}
          <View
            pointerEvents={doing === 'watching' ? 'box-none' : 'none'}
            className="absolute inset-x-3 bottom-0 h-11 justify-end pb-2">
            <ChapterBar
              spans={list.map((c) => c.end - c.start)}
              current={index}
              progress={Math.max(0, (clip.time - part.start) / (part.end - part.start))}
              scrub={
                doing === 'watching'
                  ? {
                      within: true,
                      onStart: clip.scrub.start,
                      onMove: clip.scrub.to,
                      onEnd: clip.scrub.end,
                      label: (t) => timecode(t - part.start),
                    }
                  : undefined
              }
            />
          </View>
        </View>
        <View className="gap-4 pt-4" style={{ paddingBottom: insets.bottom + 16 }}>
          {doing === 'watching' ? (
            <View className="gap-4 px-5">
              {part.name === 'Intro' ? null : (
                <Text variant="subheading" className="py-3">
                  {steps.find((s) => s.id === part.key)?.text || 'No words yet'}
                </Text>
              )}
              <View className="flex-row gap-2">
                {before ? (
                  <Button
                    size="lg"
                    variant="secondary"
                    className="flex-1"
                    label="Adjust start"
                    onPress={() => change('adjusting', part.start)}
                  />
                ) : null}
                <Button
                  size="lg"
                  variant="secondary"
                  className="flex-1"
                  label="Split"
                  disabled={!splits}
                  onPressDisabled={tooShort}
                  onPress={() => change('splitting', (part.start + part.end) / 2)}
                />
              </View>
            </View>
          ) : (
            <>
              <CutStrip
                from={doing === 'splitting' ? part.start : before.start}
                to={part.end}
                at={bar}
                cuts={cuts ?? []}
                least={range()[0]}
                most={range()[1]}
                names={doing === 'splitting' ? [part.name, next] : [before.name, part.name]}
                onGrab={() => {
                  looking.current = undefined;
                  setHeld(true);
                  clip.freeze(true);
                }}
                onMove={(t) => {
                  setBar(t);
                  clip.seek(t);
                }}
                onDrop={drop}
              />
              <View className="flex-row gap-2 px-5">
                <Button
                  size="lg"
                  variant="secondary"
                  label="Cancel"
                  onPress={() => (split ? router.back() : watch())}
                />
                <Button
                  size="lg"
                  className="flex-1"
                  label={doing === 'splitting' ? 'Split here' : 'Done'}
                  disabled={doing === 'splitting' && !splits}
                  onPressDisabled={tooShort}
                  onPress={done}
                />
              </View>
            </>
          )}
        </View>
      </View>
    </OnVideo>
  );
}
