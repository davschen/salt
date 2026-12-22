import { VideoView } from 'expo-video';
import { Stack, useRouter } from 'expo-router';
import { Play, Scissors } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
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

import { Button, Checkbox, Icon, OnVideo, SampleMedia, Text } from '@/ui';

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

/**
 * New recipe, step 2: one pass through the video. Split cuts a new chapter at the playhead and
 * opens the description for the chapter you just watched. Next stays disabled until every
 * chapter is described; tapping it says which one is missing and opens it.
 */
export function ChaptersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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

  // The ingredients of the step being described (an intro has none).
  const [listing, setListing] = useState(false);
  const step = editing === null ? undefined : list[editing];
  const hasIngredients = step !== undefined && step.name !== 'Intro';
  const entry = useIngredientEntry((step && draft.ingredients[step.key]) || [], (lines) => {
    if (step) draft.listIngredients(step.start, lines);
  });

  if (!draft.clip) return draft.preparing ? <PreparingSkeleton /> : null;

  const say = (line: string) => {
    setWhy(line);
    setTimeout(() => setWhy(''), 2500);
  };

  // The video moves into a card above the composer (and back); the panel and the composer
  // cross-fade at full size (opacity only, never scaled).
  const compose = (index: number | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(280, 'easeInEaseOut', 'opacity'));
    setEditing(index);
    setListing(false);
  };

  /** Leaves the step being described, unless an ingredient still needs something. */
  const leave = (go: () => void) => () => {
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
    compose(index);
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
  const shown = editing ?? current;
  const chapter = list[shown];
  const text = draft.text[chapter.key] ?? '';

  return (
    <OnVideo>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 bg-background">
        {/* Video, tap to play or pause. While describing it is a rounded 2:3 card, centred above
            the field, as tall as the room left, and keeps playing. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Play or pause"
          onPress={clip.toggle}
          className={editing === null ? 'flex-1' : 'mb-4 flex-1 items-center'}
          style={
            editing === null
              ? undefined
              : {
                  marginTop: insets.top + 12,
                  minHeight: height * (listing ? LISTING_VIDEO : DESCRIBE_VIDEO),
                }
          }>
          <View
            className={
              editing === null
                ? 'flex-1 self-stretch'
                : 'aspect-[2/3] h-full overflow-hidden rounded-lg'
            }>
            {clip.player ? (
              <VideoView
                player={clip.player}
                style={{ flex: 1 }}
                contentFit="cover"
                nativeControls={false}
              />
            ) : (
              <SampleMedia hue={draft.clip.hue} />
            )}
          </View>
          {!clip.playing ? (
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <Icon icon={Play} size={28} tone="on-glass-dark" filled />
            </View>
          ) : null}
        </Pressable>

        {/* The native header carries Back and Next; it hides while describing. */}
        <Stack.Screen
          options={{
            headerShown: editing === null,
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

        {editing === null ? <UploadBar upload={draft.upload} onRetry={draft.startUpload} /> : null}

        {/* Chapter panel; while describing, the composer takes its place */}
        {editing === null ? (
          <View className="gap-3 bg-background pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Describe ${chapter.name}`}
              // An earlier chapter still without words comes first.
              onPress={() => {
                const earlier = firstUndescribedUpTo(list, draft.text, shown - 1);
                edit(earlier >= 0 ? earlier : shown);
              }}
              className="gap-1 px-5">
              <Text variant="label" tone="muted">
                {chapter.name}
              </Text>
              <Text tone={text ? 'text' : 'subtle'} numberOfLines={2}>
                {text || askFor(chapter)}
              </Text>
            </Pressable>
            {shown === 0 ? (
              <View className="px-5">
                <Checkbox
                  label="Video has an introduction"
                  checked={draft.intro}
                  onChange={draft.setIntro}
                />
              </View>
            ) : null}
            {list.length === 1 ? (
              <Text variant="caption" tone="subtle" className="px-5">
                Play, and tap Split where each step starts.
              </Text>
            ) : null}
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
            <View className="flex-row items-center gap-2 px-5">
              <Text variant="caption" tone="subtle" className="flex-1">
                {timecode(clip.time)} / {timecode(clip.duration)}
              </Text>
              {selected !== null && selected > 0 ? (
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
              <Button label="Split" size="sm" icon={Scissors} onPress={split} />
            </View>
          </View>
        ) : (
          // Gives way to the video: past the room left, the description and the ingredients scroll
          // inside themselves instead of growing.
          <View className="shrink gap-2 bg-background px-5 pb-3">
            <View className="flex-row items-center justify-between gap-3">
              <Text variant="label" tone="muted">
                {list[editing].name}
              </Text>
              {editing === 0 ? (
                <Checkbox
                  label="Video has an introduction"
                  checked={draft.intro}
                  onChange={draft.setIntro}
                />
              ) : null}
            </View>
            <TextInput
              autoFocus
              onFocus={() => setListing(false)}
              multiline
              value={draft.text[list[editing].key] ?? ''}
              onChangeText={(v) => draft.describe(list[editing].start, v)}
              placeholder={askFor(list[editing])}
              placeholderTextColor={placeholder}
              // As big as the step text in cook-along mode; one line while adding ingredients.
              className={`font-heading text-heading text-text ${listing ? 'h-8 shrink-0' : 'max-h-30 min-h-15 shrink'}`}
            />
            {hasIngredients ? (
              <IngredientList entry={entry} onStart={() => setListing(true)} />
            ) : null}
            <View className="flex-row items-center gap-2">
              <Text variant="caption" tone="subtle" className="flex-1 tabular-nums">
                {timecode(clip.time)} / {timecode(clip.duration)}
              </Text>
              {/* Split while describing too: cut at the playhead and describe what's due. */}
              <Button
                label="Split"
                size="sm"
                variant="secondary"
                icon={Scissors}
                onPress={leave(split)}
              />
              {/* Next while a chapter up to the last split still needs words; then Done. */}
              {following >= 0 ? (
                <Button
                  label="Next"
                  size="sm"
                  disabled={unsettled}
                  onPressDisabled={leave(() => {})}
                  onPress={leave(() => compose(following))}
                />
              ) : (
                <Button
                  label="Done"
                  size="sm"
                  disabled={unsettled}
                  onPressDisabled={leave(() => {})}
                  onPress={leave(() => compose(null))}
                />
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
