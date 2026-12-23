import { VideoView } from 'expo-video';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Scissors } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { timecode } from '@/lib/chapters';
import { chaptersOf } from '@/lib/steps';
import { useClip } from '@/lib/use-clip';
import { Button, OnVideo, PlayBadge, SampleMedia, Text } from '@/ui';

import { barItem } from './close-draft';
import { useDraft } from './draft-store';
import { ExpandableVideo } from './expandable-video';
import { FRAME_STEP, Filmstrip } from './filmstrip';
import { useFrames, type Frame } from './use-frames';

/** From the status bar to the video: the native header (44) and some air. */
const HEADER = 56;

/**
 * One step of a new recipe, on a loop. From here you move where it starts (a strip of only the step
 * before and this one, with the bar to drag between them) or split it in two at a moment you pick.
 */
export function StepScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, split } = useLocalSearchParams<{ id: string; split?: string }>();
  const { clip: video, steps, intro, seen, move, split: splitAt } = useDraft();
  const [doing, setDoing] = useState<'watching' | 'adjusting' | 'splitting'>(
    split ? 'splitting' : 'watching',
  );
  const [full, setFull] = useState(false);
  const [why, setWhy] = useState('');
  const list = chaptersOf(steps, video?.duration ?? 0, intro);
  const at = list.findIndex((c) => c.key === id);
  const part = list[at];
  const watching = doing === 'watching';
  const clip = useClip(video, {
    autoplay: true,
    start: part?.start,
    range: part && doing !== 'adjusting' ? [part.start, part.end] : undefined,
  });
  // The pictures Salt read will do for the strip; a draft opened again reads its own.
  const { frames: own } = useFrames(
    seen.length ? null : clip.player,
    video?.duration ?? 0,
    FRAME_STEP,
  );
  const frames: Frame[] = seen.length
    ? Array.from({ length: Math.ceil((video?.duration ?? 0) / FRAME_STEP) }, (_, i) => {
        const time = i * FRAME_STEP;
        const near = seen.findLast((f) => f.time <= time + 0.5) ?? seen[0];
        return { time, image: { uri: `data:image/jpeg;base64,${near.jpeg}` } };
      })
    : own;
  useEffect(() => {
    if (!why) return;
    const gone = setTimeout(() => setWhy(''), 2500);
    return () => clearTimeout(gone);
  }, [why]);

  if (!video || !part) return null;
  // The strip shows only what this can change: the step before and this one, or just this one.
  const strip = doing === 'adjusting' ? [list[at - 1], part] : [part];
  const step = steps.find((s) => s.id === part.key);

  const cut = () => {
    const before = list.length;
    splitAt(clip.time);
    if (chaptersOf(useDraft.getState().steps, video.duration, intro).length === before)
      setWhy('Too close to the start or end');
    else router.back();
  };

  return (
    <OnVideo>
      <View className="flex-1 bg-background">
        <Stack.Screen
          options={{
            headerShown: !full,
            ...barItem(
              'Right',
              <OnVideo>
                <Button label="Done" size="bar" onPress={() => router.back()} />
              </OnVideo>,
            ),
          }}
        />
        <View
          className="z-10 mb-4 flex-1 items-center justify-center"
          style={{ marginTop: insets.top + HEADER }}>
          <ExpandableVideo
            aspect={9 / 16}
            canExpand
            full={full}
            onFull={setFull}
            onPress={clip.toggle}
            overlay={<PlayBadge visible={!clip.playing} />}
            video={
              clip.player ? (
                <VideoView
                  // No Live Text button over a paused frame (iOS).
                  allowsVideoFrameAnalysis={false}
                  player={clip.player}
                  style={{ flex: 1 }}
                  contentFit="cover"
                  nativeControls={false}
                />
              ) : (
                <SampleMedia hue={video.hue} />
              )
            }
          />
        </View>
        <View className="gap-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <View className="h-22 gap-1 px-5">
            <Text variant="label" tone="muted">
              {part.name}
            </Text>
            <Text variant="subheading" numberOfLines={2}>
              {part.name === 'Intro' ? '' : (step?.text ?? '')}
            </Text>
          </View>
          {watching ? null : (
            <>
              <Text variant="label" className="px-5" accessibilityLiveRegion="polite">
                {why ||
                  (doing === 'adjusting'
                    ? `Drag the bar to where ${part.name} starts`
                    : 'Play or slide to the moment, then split')}
              </Text>
              <Filmstrip
                chapters={strip}
                frames={frames}
                hue={video.uri ? undefined : video.hue}
                time={clip.time}
                current={strip.findIndex((c) => clip.time < c.end)}
                onScrubStart={clip.pause}
                onScrub={(by) =>
                  clip.seek(Math.max(strip[0].start, Math.min(part.end - 0.05, clip.time + by)))
                }
                onGrab={clip.pause}
                onMove={(t) => {
                  move(part.key, t);
                  // The frame it starts at, as far as it could go.
                  const moved = useDraft.getState().steps.find((s) => s.id === part.key);
                  clip.seek(moved?.start ?? t);
                }}
                onDrop={clip.play}
              />
            </>
          )}
          <View className="min-h-14 flex-row items-center gap-2 px-5">
            <Text variant="caption" tone="subtle" className="flex-1 tabular-nums">
              {`${timecode(Math.max(0, clip.time - part.start))} / ${timecode(part.end - part.start)}`}
            </Text>
            {doing === 'splitting' ? (
              <Button label="Split here" size="sm" icon={Scissors} onPress={cut} />
            ) : watching && at > 0 ? (
              <Button
                label="Adjust when step starts"
                size="sm"
                variant="secondary"
                onPress={() => {
                  setDoing('adjusting');
                  clip.seek(part.start);
                  clip.play();
                }}
              />
            ) : null}
          </View>
        </View>
      </View>
    </OnVideo>
  );
}
