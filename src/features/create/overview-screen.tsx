import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { Minus, Plus } from 'lucide-react-native';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Moving, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import {
  allDone,
  errorText,
  Limited,
  logEvent,
  notifySubscribers,
  publishPost,
  underWay,
  useCreator,
  useMe,
  useRecipe,
  useSaveRecipe,
  type Creator,
  type Recipe,
} from '@/data';
import type { Chapter } from '@/lib/chapters';
import { dropVideo, publishDraft, useDrafts, withVideo } from '@/lib/drafts';
import { published, savedAgain } from '@/lib/edits';
import { useFoot } from '@/lib/layout';
import { posted } from '@/lib/link';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { useNowPlaying } from '@/lib/now-playing';
import { GROW, growTo, pushed, scrollY, usePreview } from '@/lib/preview';
import { chaptersOf, placed, waiting } from '@/lib/steps';
import { useWeak } from '@/lib/weak-line';
import {
  ask,
  Button,
  Divider,
  haptic,
  IconButton,
  Skeleton,
  Text,
  toast,
  Toggle,
  useReducedMotion,
} from '@/ui';

import { AskButtons, AskRecipe } from './ask-recipe';
import { noteCover, openCover } from './cover';
import { useCloseDraft } from './close-draft';
import { handOffUpload, homeless, useDraft } from './draft-store';
import { editPost, postChanged, savedPost, wasPaid } from './edit-post';
import { GuessesSheet } from './guesses-sheet';
import { unsettled, type Reveal } from './ingredient-row';
import { NewVideo } from './new-video';
import { Leftovers, Row } from './overview-parts';
import { OverviewStep } from './overview-step';
import { matchRecipe, skipRecipe } from './paste';
import { PasteLater } from './paste-later';
import { mergeSteps } from './rework';
import { splitForMe, tryAgain } from './split-for-me';
import { useTimings } from './step-timer';
import { PreparingSkeleton, UploadBar } from './upload-status';
import { PullPage } from './pull-page';
import { ThumbnailRow } from './thumbnail-row';
import { useTitleToHeader } from './title-to-header';
import { useCutsSoon } from './use-cuts';
import { usePictures } from './use-pictures';
import { videoFile } from './use-video-library';
import { ready, Working } from './working';
import { useWriting, writing } from './writing';

/** How far below the top a field you're changing comes to rest. */
const FIELD = 200;
/** How long "7 steps ready" stays on the video. */
const STAY = 4000;

/** A new recipe or, with `?edit=`, one of your posted ones. */
export function OverviewScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  return edit ? <Posted id={edit} /> : <Overview />;
}

/** Fills the screen in with your posted recipe before it shows. Never someone else's. */
function Posted({ id }: { id: string }) {
  const router = useRouter();
  const { data: recipe } = useRecipe(id);
  const myId = useMe((m) => m.id);
  const open = useDraft((d) => d.postId === id);
  useEffect(() => {
    // Once: it's read again now and then, which mustn't undo what you're changing.
    if (!recipe || useDraft.getState().postId === id) return;
    if (recipe.creator.id === myId) editPost(recipe);
    else router.back();
  }, [recipe, id, myId, router]);
  return open ? <Overview edit={id} /> : null;
}

const IOS = Platform.OS === 'ios';
/**
 * New recipe, one screen the whole way through. The video stays at the top while you're asked for
 * the written recipe and Salt works; the steps land below it; then it's the finished recipe as fans
 * will see it, to check, change and publish. Watching a step, moving where it starts and splitting
 * it are a tap on its picture away.
 *
 * With `edit`, it's one of your posted recipes, already filled in, and Save takes Publish's place.
 */
function Overview({ edit }: { edit?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const under = useContext(HeaderHeightContext) || insets.top + 52;
  const draft = useDraft();
  const me = useMe();
  const { data: mine } = useCreator(me.id);
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const scroll = useAnimatedRef<Moving.ScrollView>();
  /** The title has gone into the header, more than half. */
  const [past, setPast] = useState(false);
  const turning = useTitleToHeader(under);
  const { turn } = turning;
  const { asked: answered } = draft;
  useAnimatedReaction(
    () => answered && scrollY.get() > turn,
    (now, before) => {
      if (now !== before) scheduleOnRN(setPast, now);
    },
    [answered, turn],
  );
  const still = useReducedMotion();
  const previewing = usePreview((p) => p.open);
  const settled = usePreview((p) => p.settled);
  const held = useNowPlaying((p) => p.holding);
  const keys = useKeys();
  const [barHeight, setBarHeight] = useState(0);
  useFoot(barHeight);
  /** Where the page is while the preview covers it. */
  const [scrolledTo, setScrolledTo] = useState(0);
  const [why, setWhy] = useState('');
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<'guesses' | null>(null);
  /** The ingredient being changed. */
  const [editing, setEditing] = useState<{ id: string; line: number } | null>(null);
  // "Email this to my subscribers": only with subscribers; starts at your saved default.
  const canEmail = (mine?.subscribers ?? 0) > 0;
  const [emailChoice, setEmailChoice] = useState<boolean | null>(null);
  const email = canEmail && (emailChoice ?? mine?.emailOnPublish ?? true);

  // Opened from Profile: carry on with that draft.
  const { draft: draftId } = useLocalSearchParams<{ draft?: string }>();
  useEffect(() => {
    const saved = useDrafts.getState().drafts.find((d) => d.id === draftId);
    if (!saved) return;
    useDraft.getState().prepare();
    void withVideo(saved, videoFile).then((found) => {
      if (!useDraft.getState().preparing) return; // closed meanwhile
      if (found) {
        useDraft.getState().resume(found);
        return void openCover();
      }
      useDraft.getState().reset();
      toast('This draft’s video is missing from your phone');
      router.back();
    });
  }, [draftId, router]);
  const saving = useSaveRecipe();
  const typingText = useWriting((w) => w.on);
  // A field that goes while you're in it (its step is merged away) may not say so: the keyboard does.
  useEffect(() => {
    const over = () => useWriting.setState({ on: false });
    const hid = Keyboard.addListener('keyboardDidHide', writing.onBlur);
    return () => {
      hid.remove();
      over();
    };
  }, []);
  // Salt starts the moment there's a video, while you're still deciding.
  const { clip, auto, asked, matching, raw } = draft;
  useEffect(() => {
    if (clip) void splitForMe();
  }, [clip, auto]);

  useCutsSoon();

  const opened = Boolean(clip);
  useEffect(() => {
    if (opened) {
      const what = edit ? 'posted recipe opened to edit' : 'new recipe opened';
      void underWay(what);
      logEvent('info', 'create', what);
    }
    return () => void allDone();
  }, [opened, edit]);

  const working = matching || auto === 'working' || auto === 'waiting';
  /** You've begun writing it yourself. */
  const touched = draft.steps.some((s) => s.touched);
  // Nothing gets through: it says so in the place of "We couldn't finish this one".
  const weak = useWeak(draft.line);
  const stuck = weak?.is === 'stopped' || weak?.is === 'full' ? weak : null;
  // Only what's settled shows: nothing of Salt's own before you've answered.
  const list = asked && !matching ? chaptersOf(draft.steps, clip?.duration ?? 0, draft.intro) : [];
  const stepOf = (part: Chapter) => draft.steps.find((s) => s.id === part.key)!;
  const parts = list.filter((c) => c.name !== 'Intro');
  const pictureAt = usePictures(list.map((c) => c.start));
  useTimings(list, !working && asked && Boolean(clip));
  // Salt's cover, or until that's picked the middle frame, stands in for the video while it uploads.
  const { seen } = draft;
  useEffect(() => {
    const middle = seen[Math.floor(seen.length / 2)];
    if (middle && !working && useDraft.getState().coverAt === undefined)
      useDraft.setState({ preview: { uri: `data:image/jpeg;base64,${middle.jpeg}` } });
  }, [seen, working]);

  // Each step is felt as it lands; screen readers hear the start and the end.
  const count = parts.length;
  const busy = asked && working;
  const was = useRef({ count, busy });
  useEffect(() => {
    const before = was.current;
    was.current = { count, busy };
    if (asked && count > before.count) haptic('select');
    if (busy && !before.busy) AccessibilityInfo.announceForAccessibility('Writing your recipe');
    if (!busy && before.busy && auto === 'done')
      AccessibilityInfo.announceForAccessibility(`${ready(count)}. Check the amounts.`);
  }, [count, busy, asked, auto]);

  /** What Salt says on the video goes once you've had time to read it. */
  const [quiet, setQuiet] = useState(asked && !working);
  useEffect(() => {
    if (!asked || working) return;
    const id = setTimeout(() => setQuiet(true), STAY);
    return () => {
      clearTimeout(id);
      setQuiet(false);
    };
  }, [asked, working]);

  const leave = () => {
    router.back();
    // Not at once: the screen is still sliding away. Skipped if another recipe has begun.
    setTimeout(() => {
      if (useDraft.getState().clip === clip) useDraft.getState().reset();
    }, 500);
  };
  const closePosted = () => {
    if (saving.isPending) return;
    if (!postChanged()) return leave();
    ask(
      'Save your changes?',
      undefined,
      [
        { label: 'Save', onPress: () => submit() },
        { label: 'Discard', loses: true, onPress: leave },
      ],
      'Keep editing',
    );
  };
  const close = useCloseDraft({
    glass: !past && asked,
    back: previewing,
    hidden: held,
    instead: edit ? closePosted : undefined,
    returning: Boolean(edit ?? draftId),
    // With changes to a posted recipe only the ✕ can ask what to do with them.
    swipe: !previewing && !sheet && !saving.isPending && (edit ? !postChanged() : Boolean(draftId)),
  });
  if (!clip)
    return draft.preparing ? (
      <>
        <Stack.Screen options={close} />
        <PreparingSkeleton under={under} />
      </>
    ) : null;

  const paid = draft.access === 'paid';
  const blank = parts.find((p) => !stepOf(p).text.trim());
  const unit = parts.flatMap((p) => stepOf(p).ingredients).find(unsettled);
  const reason =
    working || (blank && draft.reworking.includes(blank.key))
      ? 'Almost done'
      : !draft.title.trim()
        ? 'Add a title first'
        : blank
          ? `Describe ${blank.name} first`
          : unit
            ? `Pick a unit for ${unit.name}`
            : me.suspended && !edit
              ? 'Your account is suspended'
              : '';
  /** Nobody can pay for it yet: that comes before anything else that's missing. */
  const needsPayouts = paid && !me.payoutsReady && !(edit && wasPaid());
  const setUpPayouts = () => {
    setWhy('');
    usePayoutsFlow.getState().start(setWhy);
  };
  const guesses = parts.flatMap((p) => stepOf(p).ingredients).filter((l) => l.guess).length;

  /** Scrolls so that a field that opened rests a little below the bar at the top. */
  const reveal: Reveal = (field) =>
    field.measureInWindow((_x, y) =>
      scroll.current?.scrollTo({
        y: scrollY.get() + y - under - Math.min(FIELD, height * 0.15),
        animated: true,
      }),
    );
  /** Opens the first amount that's still a guess, or says there are none left. */
  const checkNext = () => {
    const d = useDraft.getState();
    for (const step of placed(d.steps)) {
      const line = step.ingredients.findIndex((l) => l.guess);
      if (line >= 0) return setEditing({ id: step.id, line });
    }
    setEditing(null);
    Keyboard.dismiss();
    haptic('success');
    toast('All amounts checked');
  };

  /** The recipe as it will be published; guessed amounts only if `estimates`. */
  const recipe = (estimates: boolean) => {
    const about = draft.description.trim() || draft.title.trim();
    const steps = homeless(draft);
    return {
      ...{ title: draft.title, description: draft.description },
      ...{ access: draft.access, serves: draft.serves, intro: draft.intro, media: clip },
      coverAt: draft.coverAt,
      // Yours, before Salt's picks were there: those aren't what it is.
      covers: draft.coverPicks?.length ? draft.coverPicks : draft.coverChosen ? [] : undefined,
      chapters: list.map((c) => {
        const step = steps.find((s) => s.id === c.key)!;
        const intro = c.name === 'Intro';
        return {
          start: c.start,
          // An intro's words are what the recipe is, and nothing goes in during it.
          text: intro ? about : step.text,
          timing: step.timing?.timing ?? null,
          ingredients: intro
            ? []
            : step.ingredients.map(({ qty, unit: u, name, guess }) =>
                guess && !estimates ? { qty: null, unit: '', name } : { qty, unit: u, name },
              ),
        };
      }),
    };
  };
  const creator: Creator = mine ?? {
    ...{ id: me.id, name: me.name, bio: '', price: 0, subscribers: 0 },
  };

  const publish = (estimates: boolean) => {
    setSheet(null);
    // Straight to Home, which scrolls to the new post; saving and uploading go on behind it.
    const saved = draft.savedId ? publishDraft(draft.savedId) : null;
    noteCover();
    const learn = published({ ...draft, duration: clip.duration }, draft.savedId);
    publishPost({
      ...{ creator, upload: handOffUpload(), preview: draft.preview, input: recipe(estimates) },
      onLive: () => {
        saved?.done();
        dropVideo(clip.uri);
      },
      // Subscribers hear once there's a video to watch. Sent by the server, once per recipe.
      onSent: (id) => {
        learn(id);
        void posted();
        if (email)
          void notifySubscribers(id).catch((e: unknown) =>
            logEvent('error', 'notify', errorText(e)),
          );
      },
    });
    haptic('success');
    router.dismissTo('/');
    draft.reset();
  };
  const save = (estimates: boolean) => {
    setSheet(null);
    setWhy('');
    const changed = savedPost(estimates);
    saving.mutate(changed, {
      onSuccess: () => {
        savedAgain(changed.id, changed);
        haptic('success');
        toast('Changes saved');
        leave();
      },
      onError: (e) => {
        logEvent('error', 'edit', `save failed: ${errorText(e)}`);
        setWhy('Couldn’t save. Check your connection and try again.');
      },
    });
  };
  const finish = edit ? save : publish;
  function submit() {
    if (reason) {
      setWhy(reason);
    } else if (!me.signedIn) {
      setWhy('Sign in to publish');
      router.push('/welcome');
    } else if (guesses) setSheet('guesses');
    else finish(false);
  }
  /** From the video at the top it grows into the preview; the button slides one in. */
  const preview = (over = false) => {
    useDraft.setState({ opened: 'all' });
    usePreview.setState({
      recipe: {
        ...recipe(true),
        ...{ id: 'preview', creator, pick: false, postedAt: new Date().toISOString() },
        ...{ likes: 0, onCalendars: 0, cookCount: 0 },
      } satisfies Recipe,
    });
    if (over) {
      // It plays through the very player that's at the top.
      const { player } = usePreview.getState();
      useNowPlaying.getState().setStartAt('preview', player?.currentTime ?? 0, player ?? undefined);
      if (still) return router.push('/create/preview?fade=1');
      growTo(1);
      usePreview.setState({ open: true });
      setTimeout(() => {
        if (!usePreview.getState().open) return;
        setScrolledTo(Math.max(0, scrollY.get()));
        usePreview.setState({ settled: true });
      }, GROW + 50);
      return router.push('/create/preview?over=1');
    }
    // One of its own.
    useNowPlaying.setState({ startAt: null });
    router.push('/create/preview');
  };
  /** Tapped or pulled, the video at the top becomes the preview, or says why not yet. */
  const open = () => {
    haptic('tap');
    if (!working && parts.length) return preview(true);
    growTo(0);
    setWhy('Almost done');
  };
  const mergeStep = (index: number, by: -1 | 1) => {
    const undo = mergeSteps(index, index + by);
    setEditing(null);
    toast('Steps merged', { label: 'Undo', onPress: undo });
  };
  const proceed = async () => {
    Keyboard.dismiss();
    setTyping(false);
    setWhy('');
    setWhy(await matchRecipe(raw));
  };
  const skip = () => {
    Keyboard.dismiss();
    setTyping(false);
    setWhy('');
    skipRecipe();
  };

  const bar = (
    <View
      className={`gap-2 bg-background px-5 pt-3 ${asked ? 'border-t border-background-subtle' : ''}`}
      style={{ paddingBottom: insets.bottom + 12 }}
      onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
      {why ? (
        <Text variant="label" tone="muted" className="text-center" accessibilityLiveRegion="polite">
          {why}
        </Text>
      ) : null}
      {asked ? (
        <View className="flex-row gap-2">
          <Button
            label="Preview"
            size="lg"
            variant="secondary"
            disabled={working || !parts.length}
            onPressDisabled={() => setWhy('Almost done')}
            onPress={() => preview()}
          />
          <Button
            label={needsPayouts ? 'Set up payouts' : edit ? 'Save' : 'Publish'}
            size="lg"
            loading={saving.isPending}
            className="flex-1"
            disabled={!needsPayouts && Boolean(reason)}
            onPressDisabled={submit}
            onPress={needsPayouts ? setUpPayouts : submit}
          />
        </View>
      ) : (
        <AskButtons
          raw={raw}
          onRaw={(text) => {
            useDraft.setState({ raw: text });
            setWhy('');
          }}
          typing={typing}
          onTyping={setTyping}
          onContinue={() => void proceed()}
          onSkip={skip}
        />
      )}
    </View>
  );
  return (
    <KeyboardAvoidingView
      // Only while Continue sits on it. After that the list runs on behind the keyboard, so the
      // page is there as you drag it down.
      enabled={!asked}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      {/* The title is the header's own, so it's level with the ✕. */}
      <Stack.Screen
        options={{
          ...close,
          headerTitleAlign: 'center',
          headerTitle: () =>
            asked ? (
              <Moving.View
                style={turning.small}
                accessibilityElementsHidden={!past}
                importantForAccessibility={past ? 'auto' : 'no-hide-descendants'}>
                <Text variant="label" numberOfLines={1} style={{ maxWidth: width - 144 }}>
                  {draft.title || 'New recipe'}
                </Text>
              </Moving.View>
            ) : null,
        }}
      />
      <PullPage
        pullable={asked && !typingText}
        onPull={open}
        page={scroll}
        // What comes in above (an ingredient, a longer title) doesn't move the step you're reading.
        maintainVisibleContentPosition={asked && working ? { minIndexForVisible: 0 } : undefined}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={asked}
        // Before the steps it goes at once, and Continue with it.
        keyboardDismissMode={asked ? 'interactive' : 'on-drag'}
        contentContainerStyle={{ paddingBottom: 24 + (asked ? barHeight : 0) }}>
        <NewVideo
          clip={clip}
          place={asked ? 'top' : typing ? 'typing' : 'asking'}
          under={under}
          picture={pictureAt(list[0]?.start ?? 0)?.uri}
          onOpen={open}>
          {edit || typing || (asked && quiet) || (asked && (auto === 'failed' || stuck)) ? null : (
            <Working steps={count} weak={weak} />
          )}
        </NewVideo>
        {asked ? (
          <>
            {stuck && touched ? null : stuck ? (
              <View className="gap-3 px-5 pt-3.5">
                <Text>{stuck.line}</Text>
                {stuck.is === 'stopped' ? (
                  <Button
                    label="Try again"
                    variant="secondary"
                    size="sm"
                    className="self-start"
                    onPress={tryAgain}
                  />
                ) : null}
              </View>
            ) : !working && auto === 'failed' ? (
              <View className="gap-3 px-5 pt-3.5">
                <Text>
                  {draft.limited
                    ? new Limited().message
                    : 'We couldn’t finish this one. Write it below, split the video yourself, or let us try again.'}
                </Text>
                {/* Trying again starts over, so not once you've changed something. */}
                {draft.limited || touched ? null : (
                  <Button
                    label="Try again"
                    variant="secondary"
                    size="sm"
                    className="self-start"
                    onPress={tryAgain}
                  />
                )}
              </View>
            ) : null}
            <View onLayout={(e) => turning.setTop(e.nativeEvent.layout.y)}>
              <Appear>
                <View className="px-5 pt-6 pb-5">
                  <Moving.View
                    style={turning.big}
                    onLayout={({ nativeEvent: { layout: l } }) =>
                      turning.setEnd(l.y + l.height - 8)
                    }>
                    <TextInput
                      value={draft.title}
                      {...writing}
                      onChangeText={(title) => {
                        draft.set({ title });
                        setWhy('');
                      }}
                      accessibilityLabel="Title"
                      placeholder="Title"
                      placeholderTextColor={subtle}
                      multiline
                      scrollEnabled={false}
                      submitBehavior="blurAndSubmit"
                      returnKeyType="done"
                      className="web:field-sizing-content pt-0 pb-2 font-display-caps text-title text-text"
                    />
                  </Moving.View>
                  <TextInput
                    value={draft.description}
                    {...writing}
                    onChangeText={(description) => draft.set({ description })}
                    accessibilityLabel="Description"
                    placeholder="Describe it in a sentence"
                    placeholderTextColor={subtle}
                    multiline
                    scrollEnabled={false}
                    submitBehavior="blurAndSubmit"
                    returnKeyType="done"
                    className="web:field-sizing-content py-0 font-body text-body text-text-muted"
                  />
                </View>
              </Appear>
            </View>
            <ThumbnailRow pictureAt={pictureAt} onPress={() => router.push('/create/thumbnail')} />
            <Row>
              <Text className="flex-1">Serves</Text>
              <IconButton
                icon={Minus}
                label="Fewer servings"
                variant="secondary"
                iconSize={16}
                disabled={draft.serves <= 1}
                onPress={() => draft.set({ serves: Math.max(1, draft.serves - 1) })}
              />
              <Text variant="body-strong" className="w-6 text-center">
                {draft.serves}
              </Text>
              <IconButton
                icon={Plus}
                label="More servings"
                variant="secondary"
                iconSize={16}
                onPress={() => draft.set({ serves: draft.serves + 1 })}
              />
            </Row>
            <Row>
              <View className="flex-1">
                <Text>Subscribers only</Text>
                {paid ? (
                  <Text variant="caption" tone="muted">
                    You keep 90%, minus card fees.
                  </Text>
                ) : null}
                {needsPayouts ? (
                  <View className="flex-row flex-wrap items-center">
                    {/* 44 to tap; only its words take room. */}
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel="Set up payouts"
                      onPress={setUpPayouts}
                      className="-my-3.5 min-h-11 justify-center">
                      <Text variant="caption" className="font-label underline">
                        Set up payouts
                      </Text>
                    </Pressable>
                    <Text variant="caption" tone="muted">
                      {' to post it'}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Toggle
                label="Subscribers only"
                value={paid}
                onChange={(on) => {
                  draft.set({ access: on ? 'paid' : 'free' });
                  setWhy('');
                }}
              />
            </Row>
            {canEmail && !edit ? (
              <Row>
                <Text className="flex-1">Email this to my subscribers</Text>
                <Toggle
                  label="Email this to my subscribers"
                  value={email}
                  onChange={setEmailChoice}
                />
              </Row>
            ) : null}
            {draft.pasted || working || edit ? null : <PasteLater />}
            {guesses && !working ? (
              <Row>
                <Text className="flex-1">
                  {guesses === 1 ? '1 ingredient to check' : `${guesses} ingredients to check`}
                </Text>
                <Button size="sm" label="Start" onPress={checkNext} />
              </Row>
            ) : null}
            <Leftovers parts={parts} />
            {list.map((part, i) =>
              // While Salt works, the opening it hasn't looked at yet isn't a step.
              working && part.name === 'Intro' && list.length === 1 ? null : (
                <Appear key={part.key}>
                  <View>
                    <Divider />
                    <OverviewStep
                      part={part}
                      step={stepOf(part)}
                      before={list[i - 1]}
                      after={list[i + 1]}
                      picture={pictureAt(part.start)}
                      editable={!working}
                      editing={editing?.id === part.key ? editing.line : null}
                      onEdit={(line) => {
                        if (line !== null) setEditing({ id: part.key, line });
                        // Another may have opened, which took the keyboard from this one.
                        else setEditing((now) => (now?.id === part.key ? null : now));
                      }}
                      onReveal={reveal}
                      onRight={(wasGuess) => (wasGuess ? checkNext() : setEditing(null))}
                      onOpen={(split) => {
                        // Its end is the next one's start.
                        useDraft.setState((d) => ({
                          opened:
                            d.opened === 'all'
                              ? 'all'
                              : [...d.opened, part.key, ...(list[i + 1] ? [list[i + 1].key] : [])],
                        }));
                        router.push(`/create/step?id=${part.key}${split ? '&split=1' : ''}`);
                      }}
                      onMerge={(by) => mergeStep(i, by)}
                    />
                  </View>
                </Appear>
              ),
            )}
            {working ? <Coming steps={waiting(draft.steps).length || (count ? 0 : 3)} /> : null}
          </>
        ) : (
          <AskRecipe
            raw={raw}
            onRaw={(text) => useDraft.setState({ raw: text })}
            typing={typing}
            onType={() => {
              setWhy('');
              setTyping(true);
            }}
            onTrouble={setWhy}
          />
        )}
        {/* While the preview covers everything, the bar is down here: under the video, over the page. */}
        {settled ? (
          <View
            pointerEvents="none"
            aria-hidden
            className="absolute inset-x-0"
            style={{ top: scrolledTo + height - barHeight }}>
            {bar}
          </View>
        ) : null}
      </PullPage>
      {/* The steps say it for both: it's one connection. */}
      <UploadBar upload={stuck ? null : draft.upload} onRetry={draft.startUpload} />
      {asked ? (
        <Moving.View
          pointerEvents="none"
          className="absolute inset-x-0 top-0 border-b border-background-subtle bg-background"
          style={[{ height: under }, turning.bar]}
        />
      ) : null}

      <Bottom over={asked} shown={!asked || (!typingText && !keys)} hidden={settled}>
        {bar}
      </Bottom>
      <GuessesSheet
        open={sheet === 'guesses'}
        count={guesses}
        paid={paid}
        verb={edit ? 'Save' : 'Publish'}
        onClose={() => setSheet(null)}
        onCheck={() => {
          setSheet(null);
          checkNext();
        }}
        onPublish={finish}
      />
    </KeyboardAvoidingView>
  );
}

/**
 * What's at the bottom. With `over` it lies on the end of the page, which never changes height:
 * while you type it's gone, and it comes back once the keyboard has left.
 */
function Bottom({
  over,
  shown,
  hidden,
  children,
}: {
  over: boolean;
  shown: boolean;
  /** The page has its own meanwhile, under the video. */
  hidden: boolean;
  children: ReactNode;
}) {
  const here = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    here.set(withTiming(shown ? 1 : 0, { duration: shown ? 250 : 120 }));
  }, [here, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: hidden ? 0 : here.get(),
    transform: [{ translateY: pushed.get() * 200 + (1 - here.get()) * 12 }],
  }));
  return (
    <Moving.View
      aria-hidden={!shown}
      pointerEvents={shown ? 'auto' : 'none'}
      style={[over && { position: 'absolute', left: 0, right: 0, bottom: 0 }, style]}>
      {children}
    </Moving.View>
  );
}

/** Whether the keyboard is up, until it has fully left. */
function useKeys() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(IOS ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setUp(true),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return up;
}

/** Where the next steps will be. */
function Coming({ steps }: { steps: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: steps }, (_, k) => (
        <View key={k}>
          <Divider />
          <View className="flex-row gap-3 px-5 py-4">
            <Skeleton className="h-20 w-16 rounded-sm" />
            <View className="flex-1 gap-2.5 pt-1">
              <Skeleton className="h-3.5 w-14 rounded-full" />
              <Skeleton className="h-4 w-full rounded-full" />
              <Skeleton className="h-4 w-40 rounded-full" />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Something new comes in with a short rise; without moving when motion is reduced. */
function Appear({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [shown]);
  const rise = shown.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : 12, 0] });
  return (
    <Animated.View style={{ opacity: shown, transform: [{ translateY: rise }] }}>
      {children}
    </Animated.View>
  );
}
