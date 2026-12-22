import { VideoView } from 'expo-video';
import { Stack, useRouter } from 'expo-router';
import { Maximize2, Minimize2, Play, Scissors } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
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
import { useCSSVariable } from 'uniwind';

import { Button, Checkbox, Icon, IconButton, OnVideo, SampleMedia, Text } from '@/ui';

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
import { useDraft } from './draft-store';
import { FRAME_STEP, Filmstrip } from './filmstrip';
import { IngredientList, useIngredientEntry } from './ingredient-list';
import { PreparingSkeleton, UploadBar } from './upload-status';
import { useFrames } from './use-frames';

/** The video card's least height, as a share of the screen's: while describing, and while adding
 * ingredients (which need room for a couple of rows above the keyboard). */
const DESCRIBE_VIDEO = 0.26;
const LISTING_VIDEO = 0.2;
/** From the status bar to the video card: the native header (44) and a little air. */
const HEADER = 52;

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
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;

  // The whole video, over the whole screen.
  const [full, setFull] = useState(false);
  const words = useRef<ComponentRef<typeof TextInput>>(null);

  // The chapter whose words show: the one being described, else the one at the playhead.
  const shown = editing ?? current;
  const chapter = list[shown];
  const describing = editing !== null;
  // Its ingredients (an intro has none).
  const [listing, setListing] = useState(false);
  const hasIngredients = chapter?.name !== 'Intro';
  const entry = useIngredientEntry((chapter && draft.ingredients[chapter.key]) || [], (lines) =>
    draft.listIngredients(chapter.start, lines),
  );

  if (!draft.clip) return draft.preparing ? <PreparingSkeleton /> : null;

  const say = (line: string) => {
    setWhy(line);
    setTimeout(() => setWhy(''), 2500);
  };

  // The fields glide to make room for the keyboard (and back), always at full size.
  const compose = (index: number | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(280, 'easeInEaseOut', 'opacity'));
    setEditing(index);
    setListing(false);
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
  const begin = (ingredients: boolean) => {
    if (!describing) {
      clip.play();
      setSelected(null);
      compose(shown);
    }
    setListing(ingredients);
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
                  minHeight: height * (listing ? LISTING_VIDEO : DESCRIBE_VIDEO),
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
            headerShown: !describing && !full,
            headerRight: () => (
              <Button
                label="Next"
                size="sm"
                disabled={Boolean(reason)}
                onPressDisabled={next}
                onPress={next}
              />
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
                from chapter to chapter; while describing they grow, then scroll inside
                themselves once the video is at its least height. */}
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
              <TextInput
                ref={words}
                multiline
                accessibilityLabel={`Describe ${chapter.name}`}
                onFocus={() => begin(false)}
                value={draft.text[chapter.key] ?? ''}
                onChangeText={(v) => draft.describe(chapter.start, v)}
                placeholder={askFor(chapter)}
                placeholderTextColor={placeholder}
                // As big as the step text in cook-along mode; one line while adding ingredients.
                className={`font-heading text-heading text-text ${listing ? 'h-8 shrink-0' : 'max-h-30 min-h-15 shrink'}`}
              />
              {hasIngredients ? <IngredientList entry={entry} onStart={() => begin(true)} /> : null}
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
              <Button
                label="Split"
                size="sm"
                variant={describing ? 'secondary' : 'primary'}
                icon={Scissors}
                onPress={() => leave(split)}
              />
              {/* Next while a chapter up to the last split still needs words; then Done. */}
              {describing ? (
                <Button
                  label={following >= 0 ? 'Next' : 'Done'}
                  size="sm"
                  disabled={unsettled}
                  onPressDisabled={() => leave(() => {})}
                  onPress={() => leave(() => (following >= 0 ? focus(following) : finish()))}
                />
              ) : null}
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
