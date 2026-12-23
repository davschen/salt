import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { Check, Eye, Mail, Minus, Plus } from 'lucide-react-native';
import { useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import {
  errorText,
  logEvent,
  notifySubscribers,
  publishPost,
  useCreator,
  useMe,
  type Creator,
  type Recipe,
} from '@/data';
import type { Chapter } from '@/lib/chapters';
import { publishDraft, useDrafts } from '@/lib/drafts';
import { usePreview } from '@/lib/preview';
import { RecipeHero } from '@/lib/recipe-hero';
import { chaptersOf } from '@/lib/steps';
import {
  Button,
  Divider,
  haptic,
  Icon,
  IconButton,
  Skeleton,
  Text,
  toast,
  Toggle,
  useReducedMotion,
} from '@/ui';

import { barItem, useCloseDraft } from './close-draft';
import { handOffUpload, homeless, useDraft } from './draft-store';
import { GuessesSheet } from './guesses-sheet';
import { unsettled } from './ingredient-row';
import { IngredientsSection } from './ingredients-section';
import { OverviewStep } from './overview-step';
import { PasteSheet } from './paste-sheet';
import { PayoutsSheet } from './payouts-sheet';
import { splitForMe, tryAgain } from './split-for-me';
import { useTimings } from './step-timer';
import { PreparingSkeleton, UploadBar } from './upload-status';
import { usePictures } from './use-pictures';
import { Working } from './working';

/**
 * New recipe: the finished recipe, filling itself in from the video, as fans will see it. You check
 * it, tap anything to change it, and publish from here. Watching a step, moving where it starts and
 * splitting it are a tap on its picture away.
 */
export function OverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const under = useContext(HeaderHeightContext) ?? 0;
  const draft = useDraft();
  const me = useMe();
  const { data: mine } = useCreator(me.id);
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [ingredientsAt, setIngredientsAt] = useState(0);
  const [why, setWhy] = useState('');
  const [sheet, setSheet] = useState<'paste' | 'payouts' | 'guesses' | null>(null);
  // "Email this to my subscribers": only with subscribers; starts at your saved default.
  const canEmail = (mine?.subscribers ?? 0) > 0;
  const [emailChoice, setEmailChoice] = useState<boolean | null>(null);
  const email = canEmail && (emailChoice ?? mine?.emailOnPublish ?? true);

  // Opened from Profile: carry on with that draft.
  const { draft: draftId } = useLocalSearchParams<{ draft?: string }>();
  useEffect(() => {
    const saved = useDrafts.getState().drafts.find((d) => d.id === draftId);
    if (saved) useDraft.getState().resume(saved);
  }, [draftId]);
  const { clip, auto } = draft;
  useEffect(() => {
    if (clip) void splitForMe();
  }, [clip, auto]);

  const working = auto === 'working' || auto === 'waiting';
  const list = chaptersOf(draft.steps, clip?.duration ?? 0, draft.intro);
  const stepOf = (part: Chapter) => draft.steps.find((s) => s.id === part.key)!;
  const parts = list.filter((c) => c.name !== 'Intro');
  const pictureAt = usePictures(list.map((c) => c.start));
  useTimings(list, !working && Boolean(clip));
  // The middle frame (as the server's cover) stands in for the video while it uploads.
  const { seen } = draft;
  useEffect(() => {
    const middle = seen[Math.floor(seen.length / 2)];
    if (middle && !working)
      useDraft.setState({ preview: { uri: `data:image/jpeg;base64,${middle.jpeg}` } });
  }, [seen, working]);

  // Each step is felt as it lands; screen readers hear the start and the end.
  const count = parts.length;
  const was = useRef({ count, auto });
  useEffect(() => {
    const before = was.current;
    was.current = { count, auto };
    if (auto === 'working' && count > before.count) haptic('select');
    if (auto === before.auto) return;
    if (auto === 'working') AccessibilityInfo.announceForAccessibility('Writing your recipe');
    if (auto === 'done' && before.auto === 'working')
      AccessibilityInfo.announceForAccessibility(ready(count));
  }, [count, auto]);
  const [finished, setFinished] = useState(false);
  const [lastAuto, setLastAuto] = useState(auto);
  if (auto !== lastAuto) {
    setLastAuto(auto);
    if (lastAuto === 'working' && auto === 'done') setFinished(true);
  }

  const close = useCloseDraft({ glass: false });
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
  const reason = working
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
    const { steps, intro, leftover } = useDraft.getState();
    draft.merge(index, index + by);
    toast('Steps merged', {
      label: 'Undo',
      onPress: () => useDraft.setState({ steps, intro, leftover }),
    });
  };
  const input = 'web:field-sizing-content font-body text-body text-text';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={under}
      className="flex-1 bg-background">
      <Stack.Screen
        options={{
          ...close,
          ...barItem(
            'Right',
            <Button
              label="Preview"
              icon={Eye}
              size="bar"
              variant="secondary"
              disabled={working || !parts.length}
              onPressDisabled={() => setWhy('Almost done')}
              onPress={preview}
            />,
          ),
        }}
      />
      <ScrollView
        ref={scroll}
        // What comes in above (an ingredient, a longer title) doesn't move the step you're reading.
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerClassName="pb-6">
        <RecipeHero
          clip={clip}
          until={draft.intro && list[1] ? list[1].start : clip.duration}
          what={draft.intro && list[1] ? 'the intro' : 'the video'}
        />
        {working ? (
          <Working steps={parts.map(stepOf)} />
        ) : auto === 'failed' ? (
          <View className="gap-3 px-5 pt-3.5">
            <Text>
              We couldn’t finish this one. Write or paste your recipe, or let us try again.
            </Text>
            <Button
              label="Try again"
              variant="secondary"
              size="sm"
              className="self-start"
              onPress={tryAgain}
            />
          </View>
        ) : finished ? (
          <Text variant="label" className="px-5 pt-3.5">
            {ready(count)}
          </Text>
        ) : null}

        <View className="gap-1 px-5 pt-4 pb-3">
          <TextInput
            value={draft.title}
            onChangeText={(title) => {
              draft.set({ title });
              setWhy('');
            }}
            accessibilityLabel="Title"
            placeholder="Name your recipe"
            placeholderTextColor={subtle}
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            className="web:field-sizing-content font-heading text-heading text-text"
          />
          <TextInput
            value={draft.description}
            onChangeText={(description) => draft.set({ description })}
            accessibilityLabel="Description"
            placeholder="The whole recipe in one sentence"
            placeholderTextColor={subtle}
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            className={input}
          />
        </View>
        <Divider />
        <View className="flex-row items-center gap-3 px-5 py-3">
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
        {(['free', 'paid'] as const).map((access, k) => (
          <View key={access}>
            {k > 0 ? <Divider strength="subtle" inset={20} /> : null}
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.access === access }}
              onPress={() => {
                draft.set({ access });
                setWhy('');
              }}
              className="flex-row items-center px-5 py-3">
              <View className="flex-1">
                <Text>{access === 'free' ? 'Free' : 'Paid'}</Text>
                <Text variant="caption" tone="subtle">
                  {access === 'free'
                    ? 'Anyone on salt'
                    : 'Your subscribers. You keep 90%, minus card fees.'}
                </Text>
              </View>
              {draft.access === access ? <Icon icon={Check} size={20} /> : null}
            </Pressable>
          </View>
        ))}
        {paid && !me.payoutsReady ? (
          <View className="flex-row items-center gap-3 px-5 pt-1 pb-3">
            <Text variant="caption" tone="muted" className="flex-1">
              Paid recipes need payouts set up first.
            </Text>
            <Button
              label="Set up payouts"
              size="sm"
              variant="secondary"
              onPress={() => setSheet('payouts')}
            />
          </View>
        ) : null}
        <Divider />

        <View onLayout={(e) => setIngredientsAt(e.nativeEvent.layout.y)}>
          <IngredientsSection list={list} onPaste={() => setSheet('paste')} />
        </View>
        <Divider />

        <View className="pt-1">
          {list.map((part, i) =>
            // While Salt works, the opening it hasn't looked at yet isn't a step.
            working && part.name === 'Intro' && list.length === 1 ? null : (
              <Appear key={part.key}>
                <OverviewStep
                  part={part}
                  step={stepOf(part)}
                  picture={pictureAt(part.start)}
                  hue={clip.hue + i * 24 - 40}
                  first={i === 0}
                  last={i === list.length - 1}
                  editable={!working}
                  onOpen={(split) =>
                    router.push(`/create/step?id=${part.key}${split ? '&split=1' : ''}`)
                  }
                  onMerge={(by) => mergeStep(i, by)}
                />
              </Appear>
            ),
          )}
          {working ? <Coming few={parts.length === 0} /> : null}
        </View>
      </ScrollView>
      <UploadBar upload={draft.upload} onRetry={draft.startUpload} />

      <View
        className="gap-2 border-t border-background-subtle bg-background px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}>
        {canEmail ? (
          <View className="min-h-12 flex-row items-center gap-3.5 pb-1">
            <Icon icon={Mail} size={20} />
            <Text className="flex-1">Email this to my subscribers</Text>
            <Toggle label="Email this to my subscribers" value={email} onChange={setEmailChoice} />
          </View>
        ) : null}
        {why ? (
          <Text
            variant="label"
            tone="muted"
            className="text-center"
            accessibilityLiveRegion="polite">
            {why}
          </Text>
        ) : null}
        <Button
          label="Publish"
          size="lg"
          disabled={Boolean(reason)}
          onPressDisabled={submit}
          onPress={submit}
        />
      </View>

      <PasteSheet open={sheet === 'paste'} onClose={() => setSheet(null)} />
      <PayoutsSheet open={sheet === 'payouts'} onClose={() => setSheet(null)} onTrouble={setWhy} />
      <GuessesSheet
        open={sheet === 'guesses'}
        count={guesses}
        onClose={() => setSheet(null)}
        onCheck={() => {
          setSheet(null);
          scroll.current?.scrollTo({ y: ingredientsAt, animated: true });
        }}
        onPublish={publish}
      />
    </KeyboardAvoidingView>
  );
}

const ready = (steps: number) =>
  `${steps === 1 ? '1 step' : `${steps} steps`} ready. Check the amounts.`;

/** Where the next steps will be. */
function Coming({ few }: { few: boolean }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {(few ? [0, 1, 2] : [0]).map((k) => (
        <View key={k} className="flex-row gap-3 px-5 py-2.5">
          <Skeleton className="h-20 w-16 rounded-sm" />
          <View className="flex-1 gap-2.5 pt-1">
            <Skeleton className="h-3.5 w-14 rounded-full" />
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-40 rounded-full" />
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
