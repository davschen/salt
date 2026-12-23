import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { Mail, Minus, Plus } from 'lucide-react-native';
import { useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import {
  allDone,
  errorText,
  logEvent,
  notifySubscribers,
  publishPost,
  underWay,
  useCreator,
  useMe,
  type Creator,
  type Recipe,
} from '@/data';
import type { Chapter } from '@/lib/chapters';
import { dropVideo, publishDraft, useDrafts, withVideo } from '@/lib/drafts';
import { usePreview } from '@/lib/preview';
import { chaptersOf, placed, waiting } from '@/lib/steps';
import {
  Button,
  Divider,
  haptic,
  Icon,
  IconButton,
  Segmented,
  Skeleton,
  Text,
  toast,
  Toggle,
  useReducedMotion,
} from '@/ui';

import { AskButtons, AskRecipe } from './ask-recipe';
import { useCloseDraft } from './close-draft';
import { handOffUpload, homeless, useDraft } from './draft-store';
import { GuessesSheet } from './guesses-sheet';
import { unsettled, type Reveal } from './ingredient-row';
import { IngredientsSection } from './ingredients-section';
import { NewVideo } from './new-video';
import { OverviewStep } from './overview-step';
import { matchRecipe, skipRecipe } from './paste';
import { PasteLater } from './paste-later';
import { PayoutsSheet } from './payouts-sheet';
import { mergeSteps } from './rework';
import { splitForMe, tryAgain } from './split-for-me';
import { useTimings } from './step-timer';
import { PreparingSkeleton, UploadBar } from './upload-status';
import { usePictures } from './use-pictures';
import { videoFile } from './use-video-library';
import { ready, Working } from './working';

/** How far below the top a field you're changing, or a step you go to, comes to rest. */
const [FIELD, STEP] = [200, 16];
/** How long "7 steps ready" stays on the video. */
const STAY = 4000;

/**
 * New recipe, one screen the whole way through. The video stays at the top while you're asked for
 * the written recipe and Salt works; the steps land below it; then it's the finished recipe as fans
 * will see it, to check, change and publish. Watching a step, moving where it starts and splitting
 * it are a tap on its picture away.
 */
export function OverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const under = useContext(HeaderHeightContext) || insets.top + 52;
  const draft = useDraft();
  const me = useMe();
  const { data: mine } = useCreator(me.id);
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const steps = useRef(new Map<string, ComponentRef<typeof View>>());
  /** The video is out of sight: a bar takes over the top. */
  const [past, setPast] = useState(false);
  const [why, setWhy] = useState('');
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<'payouts' | 'guesses' | null>(null);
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
      if (found) return useDraft.getState().resume(found);
      useDraft.getState().reset();
      toast('This draft’s video is missing from your phone');
      router.back();
    });
  }, [draftId, router]);
  // Salt starts the moment there's a video, while you're still deciding.
  const { clip, auto, asked, matching, raw } = draft;
  useEffect(() => {
    if (clip) void splitForMe();
  }, [clip, auto]);

  const opened = Boolean(clip);
  useEffect(() => {
    if (opened) {
      void underWay('new recipe opened');
      logEvent('info', 'create', 'new recipe opened');
    }
    return () => void allDone();
  }, [opened]);

  const working = matching || auto === 'working' || auto === 'waiting';
  // Only what's settled shows: nothing of Salt's own before you've answered.
  const list = asked && !matching ? chaptersOf(draft.steps, clip?.duration ?? 0, draft.intro) : [];
  const stepOf = (part: Chapter) => draft.steps.find((s) => s.id === part.key)!;
  const parts = list.filter((c) => c.name !== 'Intro');
  const pictureAt = usePictures(list.map((c) => c.start));
  useTimings(list, !working && asked && Boolean(clip));
  // The middle frame (as the server's cover) stands in for the video while it uploads.
  const { seen } = draft;
  useEffect(() => {
    const middle = seen[Math.floor(seen.length / 2)];
    if (middle && !working)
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

  const close = useCloseDraft({ glass: !past && asked });
  if (!clip)
    return draft.preparing ? (
      <>
        <Stack.Screen options={close} />
        <PreparingSkeleton />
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
            : paid && !me.payoutsReady
              ? 'Set up payouts first'
              : '';
  const guesses = parts.flatMap((p) => stepOf(p).ingredients).filter((l) => l.guess).length;

  /** Scrolls so that this rests `below` the bar at the top. */
  const show = (view: ComponentRef<typeof View> | undefined, below: number) =>
    view?.measureInWindow((_x, y) =>
      scroll.current?.scrollTo({ y: offset.current + y - under - below, animated: true }),
    );
  const reveal: Reveal = (field) => show(field, Math.min(FIELD, height * 0.15));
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
    publishPost({
      ...{ creator, upload: handOffUpload(), preview: draft.preview, input: recipe(estimates) },
      // Subscribers hear once there's a video to watch. Sent by the server, once per recipe.
      onLive: (id) => {
        saved?.done();
        dropVideo(clip.uri);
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
  const submit = () => {
    if (reason) {
      setWhy(reason);
      if (reason === 'Set up payouts first') setSheet('payouts');
    } else if (!me.signedIn) {
      setWhy('Sign in to publish');
      router.push('/sign-in');
    } else if (guesses) setSheet('guesses');
    else publish(false);
  };
  const preview = () => {
    useDraft.setState({ opened: 'all' });
    usePreview.setState({
      recipe: {
        ...recipe(true),
        ...{ id: 'preview', creator, pick: false, postedAt: new Date().toISOString() },
        ...{ likes: 0, onCalendars: 0, cookCount: 0 },
      } satisfies Recipe,
    });
    router.push('/create/preview');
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
  const input = 'web:field-sizing-content text-text';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      <Stack.Screen options={close} />
      <ScrollView
        ref={scroll}
        // What comes in above (an ingredient, a longer title) doesn't move the step you're reading.
        maintainVisibleContentPosition={asked && working ? { minIndexForVisible: 0 } : undefined}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        scrollEventThrottle={16}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
          setPast(asked && offset.current > height * 0.36 - under);
        }}
        contentContainerClassName="pb-6">
        <NewVideo clip={clip} place={asked ? 'top' : typing ? 'typing' : 'asking'} under={under}>
          {typing || (asked && quiet) || (asked && auto === 'failed') ? null : (
            <Working steps={count} />
          )}
        </NewVideo>
        {asked ? (
          <>
            {!working && auto === 'failed' ? (
              <View className="gap-3 px-5 pt-3.5">
                <Text>
                  We couldn’t finish this one. Write it below, split the video yourself, or let us
                  try again.
                </Text>
                {/* Trying again starts over, so not once you've changed something. */}
                {draft.steps.some((s) => s.touched) ? null : (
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
            <Appear>
              <View className="gap-1.5 px-5 pt-5 pb-3.5">
                <TextInput
                  value={draft.title}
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
                  className={`${input} font-display text-title uppercase`}
                />
                <TextInput
                  value={draft.description}
                  onChangeText={(description) => draft.set({ description })}
                  accessibilityLabel="Description"
                  placeholder="Describe it in a sentence"
                  placeholderTextColor={subtle}
                  multiline
                  scrollEnabled={false}
                  submitBehavior="blurAndSubmit"
                  returnKeyType="done"
                  className="web:field-sizing-content font-body text-body text-text-muted"
                />
              </View>
            </Appear>
            <Divider />
            <View className="min-h-14 flex-row items-center gap-3 px-5 py-2">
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
            </View>
            <Divider />
            <View className="min-h-14 flex-row items-center gap-3 px-5 py-2">
              <Text className="flex-1">Who can cook it</Text>
              <View className="w-52">
                <Segmented
                  label="Who can cook it"
                  options={[
                    { value: 'free', label: 'Everyone' },
                    { value: 'paid', label: 'Subscribers' },
                  ]}
                  value={draft.access}
                  onChange={(access) => {
                    draft.set({ access });
                    setWhy('');
                  }}
                />
              </View>
            </View>
            {paid && !me.payoutsReady ? (
              <View className="flex-row items-center gap-3 px-5 pt-1 pb-3">
                <Text variant="caption" tone="muted" className="flex-1">
                  You keep 90%, minus card fees. Set up payouts first.
                </Text>
                <Button
                  label="Set up payouts"
                  size="sm"
                  variant="secondary"
                  onPress={() => setSheet('payouts')}
                />
              </View>
            ) : null}
            {canEmail ? (
              <>
                <Divider />
                <View className="min-h-14 flex-row items-center gap-3 px-5 py-2">
                  <Icon icon={Mail} size={20} />
                  <Text className="flex-1">Email this to my subscribers</Text>
                  <Toggle
                    label="Email this to my subscribers"
                    value={email}
                    onChange={setEmailChoice}
                  />
                </View>
              </>
            ) : null}
            <Divider />
            <IngredientsSection
              list={list}
              guesses={working ? 0 : guesses}
              onCheck={checkNext}
              onStep={(id) => show(steps.current.get(id), STEP)}
            />
            {draft.pasted || working ? null : <PasteLater />}
            {list.map((part, i) =>
              // While Salt works, the opening it hasn't looked at yet isn't a step.
              working && part.name === 'Intro' && list.length === 1 ? null : (
                <Appear key={part.key}>
                  <View
                    ref={(view) => {
                      if (view) steps.current.set(part.key, view);
                      else steps.current.delete(part.key);
                    }}>
                    <Divider />
                    <OverviewStep
                      part={part}
                      step={stepOf(part)}
                      before={list[i - 1]}
                      after={list[i + 1]}
                      picture={pictureAt(part.start)}
                      hue={clip.hue + i * 24 - 40}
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
            onType={() => setTyping(true)}
          />
        )}
      </ScrollView>
      <UploadBar upload={draft.upload} onRetry={draft.startUpload} />
      {past ? (
        <View
          className="absolute inset-x-0 top-0 justify-end border-b border-background-subtle bg-background px-16 pb-3"
          style={{ height: under }}>
          <Text variant="label" numberOfLines={1} className="text-center">
            {draft.title || 'New recipe'}
          </Text>
        </View>
      ) : null}

      <View
        className={`gap-2 bg-background px-5 pt-3 ${asked ? 'border-t border-background-subtle' : ''}`}
        style={{ paddingBottom: insets.bottom + 12 }}>
        {why ? (
          <Text
            variant="label"
            tone="muted"
            className="text-center"
            accessibilityLiveRegion="polite">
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
              onPress={preview}
            />
            <Button
              label="Publish"
              size="lg"
              className="flex-1"
              disabled={Boolean(reason)}
              onPressDisabled={submit}
              onPress={submit}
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
            onTrouble={setWhy}
          />
        )}
      </View>

      <PayoutsSheet open={sheet === 'payouts'} onClose={() => setSheet(null)} onTrouble={setWhy} />
      <GuessesSheet
        open={sheet === 'guesses'}
        count={guesses}
        paid={paid}
        onClose={() => setSheet(null)}
        onCheck={() => {
          setSheet(null);
          checkNext();
        }}
        onPublish={publish}
      />
    </KeyboardAvoidingView>
  );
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
