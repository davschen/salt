import { VideoView } from 'expo-video';
import { useRouter } from 'expo-router';
import { Check, Mail, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { errorText, logEvent, notifySubscribers, publishPost, useCreator, useMe } from '@/data';
import {
  Button,
  ChapterBar,
  Divider,
  haptic,
  Icon,
  IconButton,
  SampleMedia,
  Sheet,
  Text,
  Toggle,
  OnVideo,
  PlayBadge,
} from '@/ui';

import { chapterAt } from '@/lib/chapters';
import { chaptersOf } from '@/lib/steps';
import { useClip } from '@/lib/use-clip';

import { publishDraft } from '@/lib/drafts';
import { TimingSection } from './timing-section';
import { handOffUpload, useDraft } from './draft-store';

/** Why Publish is disabled, or ''. */
function publishReason(title: string, paid: boolean, payoutsReady: boolean): string {
  if (!title.trim()) return 'Add a title first';
  if (paid && !payoutsReady) return 'Set up payouts first';
  return '';
}

/**
 * New recipe, step 3: details. A looping preview with the chapter bar (tap it to pause or
 * play), then borderless rows with full-width dividers: title, serves and who
 * can watch.
 */
export function DetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const draft = useDraft();
  const payoutsReady = useMe((m) => m.payoutsReady);
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const clip = useClip(draft.clip, { loop: true, autoplay: true, muted: true });
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [why, setWhy] = useState('');
  const [payoutsSheet, setPayoutsSheet] = useState(false);
  const [payoutsBusy, setPayoutsBusy] = useState(false);
  const myId = useMe((m) => m.id);
  const myName = useMe((m) => m.name);
  const signedIn = useMe((m) => m.signedIn);
  const { data: mine } = useCreator(myId);
  // "Email this to my subscribers": only with subscribers; starts at your saved default.
  const canEmail = (mine?.subscribers ?? 0) > 0;
  const [emailChoice, setEmailChoice] = useState<boolean | null>(null);
  const email = canEmail && (emailChoice ?? mine?.emailOnPublish ?? true);

  if (!draft.clip) return null;
  const media = draft.clip;
  const stepOf = (key?: string) => draft.steps.find((s) => s.id === key);
  const list = chaptersOf(draft.steps, clip.duration, draft.intro);
  const current = chapterAt(list, clip.time);
  const paid = draft.access === 'paid';
  /** Amounts Salt estimated from the video, that you haven't been over. */
  const guesses = list
    .filter((c) => c.name !== 'Intro')
    .flatMap((c) => stepOf(c.key)?.ingredients ?? [])
    .filter((l) => l.guess).length;
  const reason = publishReason(draft.title, paid, payoutsReady);

  const submit = () => {
    if (reason) {
      setWhy(reason);
      if (reason === 'Set up payouts first') setPayoutsSheet(true);
      return;
    }
    if (!signedIn) {
      setWhy('Sign in to publish');
      router.push('/sign-in');
      return;
    }
    // Straight to Home, which scrolls to the new post; saving and uploading go on behind it.
    const saved = draft.savedId ? publishDraft(draft.savedId) : null;
    publishPost({
      creator: mine ?? { id: myId, name: myName, bio: '', price: 0, subscribers: 0 },
      upload: handOffUpload(),
      preview: draft.preview,
      input: {
        title: draft.title,
        // No description field: the intro's sentence says what the recipe is, else what you pasted.
        description:
          (draft.intro ? (stepOf(list[0]?.key)?.text ?? '').trim() : '') || draft.description,
        access: draft.access,
        serves: draft.serves,
        intro: draft.intro,
        media,
        chapters: list.map((c) => ({
          start: c.start,
          text: stepOf(c.key)?.text ?? '',
          timing: stepOf(c.key)?.timing?.timing ?? null,
          // An intro has none (its step may have had some before it became the intro).
          ingredients:
            c.name === 'Intro'
              ? []
              : (stepOf(c.key)?.ingredients ?? []).map(({ qty, unit, name, guess }) =>
                  guess && !draft.estimates ? { qty: null, unit: '', name } : { qty, unit, name },
                ),
        })),
      },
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

  const input = 'font-body text-body text-text';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {/* Preview and chapter bar: tap to pause or play */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Play or pause"
          onPress={clip.toggle}
          className="items-center gap-3 pt-2 pb-5">
          <View className="aspect-[9/16] w-[44%] overflow-hidden rounded-lg bg-secondary">
            {clip.player ? (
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
            )}
            <OnVideo>
              <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                <PlayBadge visible={!clip.playing} />
              </View>
            </OnVideo>
          </View>
          <View className="w-[44%]">
            <ChapterBar
              spans={list.map((c) => c.end - c.start)}
              current={current}
              progress={
                (clip.time - list[current].start) /
                Math.max(0.1, list[current].end - list[current].start)
              }
            />
          </View>
        </Pressable>

        <Divider />
        <View className="gap-1 px-5 py-3.5">
          <Text variant="label" tone="muted">
            Title *
          </Text>
          <TextInput
            value={draft.title}
            onChangeText={(title) => {
              draft.set({ title });
              setWhy('');
            }}
            placeholder="Name your recipe"
            placeholderTextColor={placeholder}
            returnKeyType="done"
            className={input}
          />
        </View>
        <Divider />
        <View className="flex-row items-center px-5 py-3">
          <Text variant="label" tone="muted" className="flex-1">
            Serves
          </Text>
          <View className="flex-row items-center gap-3">
            <IconButton
              icon={Minus}
              label="Fewer"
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
              label="More"
              variant="secondary"
              iconSize={16}
              onPress={() => draft.set({ serves: draft.serves + 1 })}
            />
          </View>
        </View>
        {guesses ? (
          <>
            <Divider />
            <View className="flex-row items-center gap-3.5 px-5 py-3">
              <View className="flex-1">
                <Text>Use estimated amounts</Text>
                <Text variant="caption" tone="subtle">
                  {`We guessed ${guesses === 1 ? '1 amount' : `${guesses} amounts`} from your video. If this is off, ${guesses === 1 ? 'it says' : 'they say'} “As needed”.`}
                </Text>
              </View>
              <Toggle
                label="Use estimated amounts"
                value={draft.estimates}
                onChange={(estimates) => draft.set({ estimates })}
              />
            </View>
          </>
        ) : null}
        <Divider />
        <Text variant="label" tone="muted" className="px-5 pt-3.5 pb-1">
          Who can watch
        </Text>
        {(['free', 'paid'] as const).map((a, k) => (
          <View key={a}>
            {k > 0 ? <Divider strength="subtle" inset={20} /> : null}
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.access === a }}
              onPress={() => {
                draft.set({ access: a });
                setWhy('');
              }}
              className="flex-row items-center px-5 py-3">
              <View className="flex-1">
                <Text>{a === 'free' ? 'Free' : 'Paid'}</Text>
                <Text variant="caption" tone="subtle">
                  {a === 'free'
                    ? 'Anyone on salt'
                    : 'Your subscribers. You keep 90%, minus card fees.'}
                </Text>
              </View>
              {draft.access === a ? <Icon icon={Check} size={20} /> : null}
            </Pressable>
          </View>
        ))}
        {paid && !payoutsReady ? (
          <View className="flex-row items-center gap-3 px-5 pt-1 pb-3">
            <Text variant="caption" tone="muted" className="flex-1">
              Paid recipes need payouts set up first.
            </Text>
            <Button
              label="Set up payouts"
              size="sm"
              variant="secondary"
              onPress={() => setPayoutsSheet(true)}
            />
          </View>
        ) : null}
        <TimingSection list={list} />
        <Divider />
        <View className="h-6" />
      </ScrollView>

      <View className="gap-2 px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        {canEmail ? (
          <View className="min-h-12 flex-row items-center gap-3.5 pb-1">
            <Icon icon={Mail} size={20} />
            <Text className="flex-1">Email this to my subscribers</Text>
            <Toggle label="Email this to my subscribers" value={email} onChange={setEmailChoice} />
          </View>
        ) : null}
        {why ? (
          <Text variant="label" tone="muted" className="text-center">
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

      <Sheet open={payoutsSheet} onClose={() => setPayoutsSheet(false)} label="Set up payouts">
        <View className="gap-3 px-5 pt-1">
          <Text variant="subheading">Set up payouts</Text>
          <Text tone="muted">
            {
              "Subscribers pay through Stripe, and Stripe pays you. Add your details on Stripe's page, then you'll come back here."
            }
          </Text>
          <Button
            label="Continue to Stripe"
            loading={payoutsBusy}
            onPress={() => {
              setPayoutsBusy(true);
              void setUpPayouts()
                .finally(() => setPayoutsBusy(false))
                .then(
                  (ready) => {
                    setPayoutsSheet(false);
                    setWhy(ready ? '' : 'Payouts are not finished yet');
                  },
                  () => setWhy("Couldn't reach Stripe. Try again."),
                );
            }}
          />
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}
