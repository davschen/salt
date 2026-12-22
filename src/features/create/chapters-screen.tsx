import { VideoView } from 'expo-video';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { NativeStackNavigationOptions } from 'expo-router';
import { Maximize2, Minimize2, Play, Scissors, X } from 'lucide-react-native';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
} from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Checkbox, Icon, IconButton, OnVideo, SampleMedia, Text, toast } from '@/ui';

import {
  askFor,
  chapterAt,
  chapters as toChapters,
  describeAfterSplit,
  firstUndescribed,
  firstUndescribedUpTo,
  nextReason,
  timecode,
} from '@/lib/chapters';
import { useClip } from '@/lib/use-clip';
import { useMe } from '@/data';
import { useDrafts } from '@/lib/drafts';
import { closeDraft, useDraft } from './draft-store';
import { FRAME_STEP, Filmstrip } from './filmstrip';
import { ChapterFields, useIngredientEntry } from './ingredient-list';
import { PreparingSkeleton, UploadBar } from './upload-status';
import { useFrames } from './use-frames';

/** The video card's least height, as a share of the screen's. */
const LEAST_VIDEO = 0.25;
/** From the status bar to the video card: the native header (44) and some air. */
const HEADER = 56;

/**
 * New recipe, step 2: one pass through the video. The video is a 2:3 card (full screen from its
 * corner) over the words of the chapter you're on, the film strip and Split. Tapping the words
 * makes room for the keyboard: the same fields stay, the strip and the header step aside. Split
 * cuts a new chapter at the playhead and goes to the words of the chapter you just watched. Next
 * stays disabled until every chapter is described; tapping it says which one is missing.
 */
export function ChaptersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const draft = useDraft();
  const myId = useMe((m) => m.id);
  // Opened from Profile: carry on with that draft.
  const { draft: draftId } = useLocalSearchParams<{ draft?: string }>();
  useEffect(() => {
    const saved = useDrafts.getState().drafts.find((d) => d.id === draftId);
    if (saved) useDraft.getState().resume(saved);
  }, [draftId]);
  const clip = useClip(draft.clip);
  const { frames, note: framesNote } = useFrames(clip.player, clip.duration, FRAME_STEP);
  // The middle frame (as the server's cover) stands in for the video while it uploads.
  useEffect(() => {
    const middle = frames[Math.floor(frames.length / 2)];
    if (middle) useDraft.setState({ preview: middle.image });
  }, [frames]);
  const list = toChapters(draft.marks, clip.duration, draft.intro);
  const current = chapterAt(list, clip.time);
  const [editing, setEditing] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [why, setWhy] = useState('');

  // The whole video, over the whole screen.
  const [full, setFull] = useState(false);
  const words = useRef<ComponentRef<typeof TextInput>>(null);

  // The chapter whose words show: the one being described, else the one at the playhead.
  const shown = editing ?? current;
  const chapter = list[shown];
  const describing = editing !== null;
  // Its ingredients (an intro has none).
  const hasIngredients = chapter?.name !== 'Intro';
  const entry = useIngredientEntry((chapter && draft.ingredients[chapter.key]) || [], (lines) =>
    draft.listIngredients(chapter.start, lines),
  );

  const close = () => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    clip.pause();
    closeDraft(myId).then(
      (kept) => {
        if (!kept) return;
        // Opened from Profile, you're back there already.
        if (draftId) toast('Draft saved');
        else
          toast('Draft saved in your profile', {
            label: 'View',
            onPress: () => router.navigate('/profile'),
          });
      },
      () => toast('Couldn’t save the draft'),
    );
    router.back();
  };
  // Closing is only ever the ✕: no swipe (the stack's options), and Android's back does nothing
  // here but leave full screen.
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        setFull(false);
        return true;
      });
      return () => back.remove();
    }, [setFull]),
  );
  // The header's buttons, 44 tall like the system's. iOS puts them on a glass of its own (a light
  // ring round Next, and light under a light ✕), so that's turned off: the ✕ is dark on ours.
  const barItem = (side: 'Left' | 'Right', element: ReactElement) =>
    Platform.OS === 'ios'
      ? {
          [`unstable_header${side}Items`]: () => [
            { type: 'custom', element, hidesSharedBackground: true },
          ],
        }
      : { [`header${side}`]: () => element };
  const closeHeader: NativeStackNavigationOptions = {
    headerBackVisible: false,
    ...barItem('Left', <IconButton icon={X} label="Close" variant="glass" bar onPress={close} />),
  };

  if (!draft.clip)
    return draft.preparing ? (
      <>
        <Stack.Screen options={closeHeader} />
        <PreparingSkeleton />
      </>
    ) : null;

  const say = (line: string) => {
    setWhy(line);
    setTimeout(() => setWhy(''), 2500);
  };

  // The fields glide to make room for the keyboard (and back), always at full size.
  const compose = (index: number | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(280, 'easeInEaseOut', 'opacity'));
    setEditing(index);
  };
  /** Opens a chapter's words with the cursor in them (once the screen has switched to it). */
  const focus = (index: number) => {
    compose(index);
    setTimeout(() => words.current?.focus(), 0);
  };
  const finish = () => {
    Keyboard.dismiss();
    compose(null);
  };

  /** Leaves the step being described, unless an ingredient still needs something. */
  const leave = (go: () => void) => {
    const missing = hasIngredients ? entry.settle() : '';
    if (missing) say(missing);
    else go();
  };
  const unsettled = hasIngredients && entry.unsettled;

  // Describing plays the video on: from the chapter's start if it isn't already playing there.
  const edit = (index: number) => {
    const target = toChapters(useDraft.getState().marks, clip.duration, useDraft.getState().intro)[
      index
    ];
    if (target && (clip.time < target.start - 0.05 || clip.time >= target.end))
      clip.seek(target.start);
    clip.play();
    setSelected(null);
    focus(index);
  };
  // Tapping into the words or the ingredients: describe the chapter showing.
  const begin = () => {
    if (describing) return;
    clip.play();
    setSelected(null);
    compose(shown);
  };

  const split = () => {
    const before = draft.marks.length;
    draft.split(clip.time);
    if (useDraft.getState().marks.length === before) {
      say('Too close to another split');
      return;
    }
    // Describe the first chapter before the split still without words; if they all have
    // some, the chapter the split just started.
    const after = toChapters(useDraft.getState().marks, clip.duration, draft.intro);
    edit(describeAfterSplit(after, useDraft.getState().text, clip.time));
  };

  const reason = nextReason(list, draft.text);
  const next = () => {
    if (reason) {
      say(reason);
      edit(firstUndescribed(list, draft.text));
      return;
    }
    clip.pause();
    router.push('/create/details');
  };

  // While describing: the next chapter up to the last split still without words, if any.
  const following =
    editing === null ? -1 : firstUndescribedUpTo(list, draft.text, list.length - 2, editing);

  return (
    <OnVideo>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 bg-background">
        {/* The video, tap to play or pause: a rounded 2:3 card as tall as the room left, or the
            whole frame over the whole screen. */}
        <View
          className={full ? 'flex-1' : 'mb-4 flex-1 items-center justify-center'}
          style={
            full
              ? undefined
              : {
                  marginTop: insets.top + (describing ? 12 : HEADER),
                  minHeight: height * LEAST_VIDEO,
                }
          }>
          <View
            className={
              full ? 'flex-1 self-stretch' : 'aspect-[2/3] h-full overflow-hidden rounded-lg'
            }
            // Never wider than the page (with the keyboard down there's height to spare).
            style={full ? undefined : { maxHeight: (width - 40) * 1.5 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Play or pause"
              onPress={clip.toggle}
              className="flex-1">
              {clip.player ? (
                <VideoView
                  player={clip.player}
                  style={{ flex: 1 }}
                  contentFit={full ? 'contain' : 'cover'}
                  nativeControls={false}
                />
              ) : (
                <SampleMedia hue={draft.clip.hue} />
              )}
            </Pressable>
            {!clip.playing ? (
              <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                <Icon icon={Play} size={28} tone="on-glass-dark" filled />
              </View>
            ) : null}
            {describing ? null : (
              <View className="absolute right-3" style={{ bottom: full ? insets.bottom + 12 : 12 }}>
                <IconButton
                  icon={full ? Minimize2 : Maximize2}
                  iconSize={16}
                  variant="glass"
                  label={full ? 'Close full screen' : 'Full screen'}
                  onPress={() => {
                    LayoutAnimation.configureNext(
                      LayoutAnimation.create(280, 'easeInEaseOut', 'opacity'),
                    );
                    setFull(!full);
                  }}
                />
              </View>
            )}
          </View>
        </View>

        {/* The native header carries Back and Next; it hides while describing and in full
            screen. */}
        <Stack.Screen
          options={{
            ...closeHeader,
            headerShown: !describing && !full,
            ...barItem(
              'Right',
              <OnVideo>
                <Button
                  label="Next"
                  size="bar"
                  disabled={Boolean(reason)}
                  onPressDisabled={next}
                  onPress={next}
                />
              </OnVideo>,
            ),
          }}
        />

        {describing || full ? null : (
          <UploadBar upload={draft.upload} onRetry={draft.startUpload} />
        )}

        {full ? null : (
          <View
            className={describing ? 'shrink gap-2 pb-3' : 'gap-3'}
            style={describing ? undefined : { paddingBottom: insets.bottom + 12 }}>
            {/* The chapter's words. One height while you watch, so the video doesn't change size
                from chapter to chapter; while describing they grow, then scroll
                together once the video is at its least height. */}
            <View className={`gap-2 px-5 ${describing ? 'shrink' : 'h-47'}`}>
              <View className="h-6 flex-row items-center justify-between gap-3">
                <Text variant="label" tone="muted">
                  {chapter.name}
                </Text>
                {shown === 0 ? (
                  <Checkbox
                    label="Video has an introduction"
                    checked={draft.intro}
                    onChange={draft.setIntro}
                  />
                ) : null}
              </View>
              <ChapterFields
                name={chapter.name}
                placeholder={askFor(chapter)}
                text={draft.text[chapter.key] ?? ''}
                onText={(v) => draft.describe(chapter.start, v)}
                words={words}
                entry={hasIngredients ? entry : null}
                onStart={begin}
              />
              {!describing && list.length === 1 ? (
                <Text variant="caption" tone="subtle" className="mt-auto">
                  Play, and tap Split where each step starts.
                </Text>
              ) : null}
            </View>

            {describing ? null : (
              <>
                <Filmstrip
                  chapters={list}
                  frames={frames}
                  hue={draft.clip?.uri ? undefined : draft.clip?.hue}
                  time={clip.time}
                  current={current}
                  selected={selected}
                  onScrubStart={clip.pause}
                  onScrub={clip.seekBy}
                  onSelect={(k) => {
                    clip.seek(list[k].start);
                    setSelected(k === selected ? null : k);
                  }}
                />
                {process.env.EXPO_PUBLIC_DEBUG === '1' ? (
                  <Text variant="caption" tone="subtle" className="px-5">
                    {`frames: ${framesNote}`}
                  </Text>
                ) : null}
              </>
            )}

            <View className="flex-row items-center gap-2 px-5">
              <Text variant="caption" tone="subtle" className="flex-1 tabular-nums">
                {timecode(clip.time)} / {timecode(clip.duration)}
              </Text>
              {!describing && selected !== null && selected > 0 ? (
                <Button
                  label={`Delete ${list[selected].name}`}
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    draft.unsplit(selected);
                    setSelected(null);
                  }}
                />
              ) : null}
              {/* Describing has one way on: Next while a chapter up to the last split still needs words; then Done. */}
              {describing ? (
                <Button
                  label={following >= 0 ? 'Next' : 'Done'}
                  size="sm"
                  disabled={unsettled}
                  onPressDisabled={() => leave(() => {})}
                  onPress={() => leave(() => (following >= 0 ? focus(following) : finish()))}
                />
              ) : (
                <Button label="Split" size="sm" icon={Scissors} onPress={split} />
              )}
            </View>
          </View>
        )}

        {why ? (
          <View
            pointerEvents="none"
            className="absolute inset-x-0 items-center"
            style={{ top: insets.top + 56 }}>
            <View className="rounded-full border border-secondary-subtle bg-secondary px-3.5 py-2">
              <Text variant="label">{why}</Text>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </OnVideo>
  );
}
