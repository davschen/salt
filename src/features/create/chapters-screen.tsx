import { VideoView } from 'expo-video';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Scissors } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Checkbox, OnVideo, PlayBadge, SampleMedia, Text, useReducedMotion } from '@/ui';

import {
  askFor,
  chapterAt,
  describeAfterSplit,
  firstUndescribed,
  firstUndescribedUpTo,
  nextReason,
  timecode,
} from '@/lib/chapters';
import { amount } from '@/lib/ingredients';
import { chaptersOf, waiting, wordsOf, type Step } from '@/lib/steps';
import { useClip } from '@/lib/use-clip';
import { useDrafts } from '@/lib/drafts';
import { barItem, useCloseDraft } from './close-draft';
import { useDraft, type Made } from './draft-store';
import { splitForMe } from './split-for-me';
import { FRAME_STEP, Filmstrip } from './filmstrip';
import { ExpandableVideo } from './expandable-video';
import { ChapterFields, useIngredientEntry } from './ingredient-list';
import { PreparingSkeleton, UploadBar } from './upload-status';
import { useFrames } from './use-frames';

/** The video card's least height, as a share of the screen's. */
const LEAST_VIDEO = 0.25;
/** From the status bar to the video card: the native header (44) and some air. */
const HEADER = 56;

/** What Salt did, in one line: "We split your video, wrote the steps and added ingredients." */
function madeLine({ steps, ingredients }: Made) {
  const did = [
    'split your video',
    ...(steps ? ['wrote the steps'] : []),
    ...(ingredients ? ['added ingredients'] : []),
  ];
  const last = did.length > 1 ? ` and ${did.pop()}` : '';
  return `We ${did.join(', ')}${last}.`;
}

/** The recipe and the video give different amounts of something: which is right? */
function Said({
  says,
  line,
  onAnswer,
}: {
  says: NonNullable<Step['says']>;
  line: Step['ingredients'][number];
  onAnswer: (use: boolean) => void;
}) {
  const said = amount({ ...says, name: '' });
  return (
    <View className="mt-auto gap-2">
      <Text variant="label" numberOfLines={1}>{`${line.name}: you say ${said} in the video`}</Text>
      <View className="flex-row gap-2">
        <Button size="sm" label={`Use ${said}`} onPress={() => onAnswer(true)} />
        <Button
          size="sm"
          variant="secondary"
          label={`Keep ${amount(line)}`}
          onPress={() => onAnswer(false)}
        />
      </View>
    </View>
  );
}

/**
 * New recipe, step 3: one pass through the video. The video is a 2:3 card (full screen from its
 * corner) over the words of the chapter you're on, the film strip and Split. Tapping the words
 * makes room for the keyboard: the same fields stay, the strip and the header step aside. Split
 * cuts a new chapter at the playhead and goes to the words of the chapter you just watched. Next
 * stays disabled until every chapter is described; tapping it says which one is missing.
 */
export function ChaptersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const draft = useDraft();
  // Opened from Profile: carry on with that draft.
  const { draft: draftId } = useLocalSearchParams<{ draft?: string }>();
  useEffect(() => {
    const saved = useDrafts.getState().drafts.find((d) => d.id === draftId);
    if (saved) useDraft.getState().resume(saved);
  }, [draftId]);
  const clip = useClip(draft.clip);
  const { frames, note: framesNote } = useFrames(clip.player, clip.duration, FRAME_STEP);
  // Salt's first go at the steps.
  const still = useReducedMotion();
  const picked = Boolean(draft.clip);
  useEffect(() => {
    if (picked) void splitForMe(still);
  }, [picked, still]);
  // The middle frame (as the server's cover) stands in for the video while it uploads.
  useEffect(() => {
    const middle = frames[Math.floor(frames.length / 2)];
    if (middle) useDraft.setState({ preview: middle.image });
  }, [frames]);
  const list = chaptersOf(draft.steps, clip.duration, draft.intro);
  const current = chapterAt(list, clip.time);
  const text = wordsOf(draft.steps);
  /** Written in the recipe, and next to get a place in the video. */
  const toPlace = waiting(draft.steps)[0];
  const [editing, setEditing] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  /** Choosing which neighbour the selected chapter joins. */
  const [merging, setMerging] = useState(false);
  /** The recipe before the last merge, to go back to for a moment. */
  const [undo, setUndo] = useState<Pick<
    ReturnType<typeof useDraft.getState>,
    'steps' | 'intro' | 'leftover'
  > | null>(null);
  useEffect(() => {
    if (!undo) return;
    const late = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(late);
  }, [undo]);
  const [why, setWhy] = useState('');

  // The whole video, over the whole screen.
  const [full, setFull] = useState(false);
  /** The cursor is moving to another chapter's words: the keyboard can blink away meanwhile. */
  const moving = useRef(false);
  const words = useRef<ComponentRef<typeof TextInput>>(null);

  // The chapter whose words show: the one being described, else the one at the playhead.
  const shown = editing ?? current;
  const chapter = list[shown];
  // Undefined for a moment while a draft opens; read here so nothing below needs the chapter then.
  const key = chapter?.key ?? '';
  const describing = editing !== null;
  const working = draft.auto === 'working';
  const step = draft.steps.find((s) => s.id === key);
  // Its ingredients (an intro has none).
  const hasIngredients = chapter?.name !== 'Intro';
  const entry = useIngredientEntry(step?.ingredients ?? [], (lines) =>
    draft.listIngredients(key, lines),
  );

  const closeHeader = useCloseDraft({ glass: true, onClose: clip.pause });

  const say = (line: string) => {
    setWhy(line);
    setTimeout(() => setWhy(''), 2500);
  };

  // The fields glide to make room for the keyboard (and back), always at full size.
  const compose = (index: number | null) => {
    setMerging(false);
    setUndo(null);
    const theirs = index === null ? undefined : list[index]?.key;
    if (theirs) draft.touch(theirs);
    LayoutAnimation.configureNext(LayoutAnimation.create(280, 'easeInEaseOut', 'opacity'));
    setEditing(index);
  };

  // The keyboard put away (dragged down, or Android's back) ends describing, like Done.
  const putAway = useEffectEvent(() => {
    if (!describing || moving.current) return;
    const missing = hasIngredients ? entry.settle() : '';
    if (missing) say(missing);
    else compose(null);
  });
  useEffect(() => {
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => putAway(),
    );
    return () => hide.remove();
  }, []);

  if (!draft.clip)
    return draft.preparing ? (
      <>
        <Stack.Screen options={closeHeader} />
        <PreparingSkeleton />
      </>
    ) : null;

  /** Opens a chapter's words with the cursor in them (once the screen has switched to it). */
  const focus = (index: number) => {
    compose(index);
    moving.current = true;
    setTimeout(() => (moving.current = false), 500);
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
    const target = chaptersOf(useDraft.getState().steps, clip.duration, useDraft.getState().intro)[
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
    setUndo(null);
    const before = list.length;
    draft.split(clip.time);
    if (chaptersOf(useDraft.getState().steps, clip.duration, draft.intro).length === before) {
      say('Too close to another split');
      return;
    }
    if (toPlace) return; // its words were written already
    // Describe the first chapter before the split still without words; if they all have
    // some, the chapter the split just started.
    const after = chaptersOf(useDraft.getState().steps, clip.duration, draft.intro);
    edit(describeAfterSplit(after, wordsOf(useDraft.getState().steps), clip.time));
  };

  const join = (from: number, into: number) => {
    const { steps, intro, leftover } = useDraft.getState();
    draft.merge(from, into);
    setUndo({ steps, intro, leftover });
    setMerging(false);
    setSelected(null);
    clip.seek(list[Math.min(from, into)].start);
    AccessibilityInfo.announceForAccessibility(`Merged with ${list[into].name}`);
  };
  const neighbours =
    selected === null ? [] : [selected - 1, selected + 1].filter((k) => k >= 0 && k < list.length);
  // With one neighbour there's nothing to choose.
  const unsplit = () => {
    if (selected === null) return;
    if (neighbours.length === 1) return join(selected, neighbours[0]);
    clip.pause();
    setMerging(true);
  };

  const reason = nextReason(list, text) || (toPlace ? 'Tap Split where the next step starts' : '');
  const next = () => {
    if (reason) {
      say(reason);
      if (nextReason(list, text)) edit(firstUndescribed(list, text));
      return;
    }
    clip.pause();
    draft.settleSteps();
    router.push('/create/details');
  };

  // While describing: the next chapter up to the last split still without words, if any.
  const following =
    editing === null ? -1 : firstUndescribedUpTo(list, text, list.length - 2, editing);

  return (
    <OnVideo>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 bg-background">
        {/* The video, tap to play or pause: a rounded 2:3 card as tall as the room left. Full
            screen it grows over everything else here. */}
        <View
          className="z-10 mb-4 flex-1 items-center justify-center"
          style={{
            marginTop: insets.top + (describing ? 12 : HEADER),
            minHeight: height * LEAST_VIDEO,
          }}>
          <ExpandableVideo
            aspect={frames[0] ? frames[0].image.width / frames[0].image.height : 9 / 16}
            canExpand={!describing}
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
                <SampleMedia hue={draft.clip.hue} />
              )
            }
          />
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

        <View
          accessibilityElementsHidden={full}
          importantForAccessibility={full ? 'no-hide-descendants' : 'auto'}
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
              ) : step?.check && !step.touched ? (
                <Text variant="caption" tone="muted">
                  Check this cut
                </Text>
              ) : null}
            </View>
            <ChapterFields
              name={chapter.name}
              placeholder={askFor(chapter)}
              text={text[key] ?? ''}
              onText={(v) => draft.describe(key, v)}
              words={words}
              entry={hasIngredients ? entry : null}
              onStart={begin}
            />
            {describing ? null : merging ? (
              <Text variant="label" className="mt-auto" accessibilityLiveRegion="polite">
                Merge with which step?
              </Text>
            ) : step?.says ? (
              <Said
                says={step.says}
                line={step.ingredients[step.says.line]}
                onAnswer={(use) => draft.answer(step.id, use)}
              />
            ) : working || draft.made ? (
              <Text variant="label" className="mt-auto" accessibilityLiveRegion="polite">
                {working ? 'Splitting your video' : madeLine(draft.made!)}
              </Text>
            ) : toPlace || list.length === 1 ? (
              <Text variant="caption" tone="subtle" numberOfLines={2} className="mt-auto">
                {draft.auto === 'failed' ? 'We couldn’t split this one. ' : ''}
                {toPlace
                  ? `Tap Split where this starts: ${toPlace.text}`
                  : 'Play, and tap Split where each step starts.'}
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
                pick={merging ? neighbours : null}
                onGrab={(k) => {
                  clip.pause();
                  setUndo(null);
                  useDraft.setState({ made: null });
                  setSelected(k);
                }}
                onMove={(k, t) => {
                  draft.move(list[k].key, t);
                  // The frame it cuts at, as far as it could go.
                  const moved = useDraft.getState().steps.find((s) => s.id === list[k].key);
                  clip.seek(moved?.start ?? t);
                }}
                onDrop={clip.play}
                onSelect={(k) => {
                  // Seen, now that you're going through the steps.
                  useDraft.setState({ made: null });
                  if (merging) {
                    if (selected !== null && neighbours.includes(k)) join(selected, k);
                    else setMerging(false);
                    return;
                  }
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
            {describing ? null : merging ? (
              <Button
                label="Cancel"
                size="sm"
                variant="secondary"
                onPress={() => setMerging(false)}
              />
            ) : undo ? (
              <Button
                label="Undo"
                accessibilityLabel="Undo merge"
                size="sm"
                variant="secondary"
                onPress={() => {
                  useDraft.setState(undo);
                  setUndo(null);
                }}
              />
            ) : selected !== null && list[selected] && list.length > 1 ? (
              <Button
                // Joins it to the chapter before or after.
                label="Unsplit"
                accessibilityLabel={`Unsplit ${list[selected].name}`}
                size="sm"
                variant="secondary"
                onPress={unsplit}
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
            ) : merging ? null : (
              <Button label="Split" size="sm" icon={Scissors} onPress={split} />
            )}
          </View>
        </View>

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
