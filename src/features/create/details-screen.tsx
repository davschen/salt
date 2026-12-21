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

import {
  errorText,
  finishUpload,
  logEvent,
  notifySubscribers,
  useCreator,
  useMe,
  usePublish,
} from '@/data';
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
} from '@/ui';

import { chapterAt, chapters as toChapters } from '@/lib/chapters';
import { parseIngredients } from '@/lib/ingredients';
import { useClip } from '@/lib/use-clip';

import { handOffUpload, useDraft } from './draft-store';

/** Why Publish is disabled, or ''. */
function publishReason(title: string, paid: boolean, payoutsReady: boolean): string {
  if (!title.trim()) return 'Add a title first';
  if (paid && !payoutsReady) return 'Set up payouts first';
  return '';
}

/**
 * New recipe, step 3: details. A looping preview with the chapter bar (tap it to go back to
 * chapters), then borderless rows with full-width dividers: title, description, serves and who
 * can watch.
 */
export function DetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const draft = useDraft();
  const payoutsReady = useMe((m) => m.payoutsReady);
  const setUpPayouts = useMe((m) => m.setUpPayouts);
  const clip = useClip(draft.clip, { loop: true, autoplay: true, muted: true });
  const publish = usePublish();
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [why, setWhy] = useState('');
  const [payoutsSheet, setPayoutsSheet] = useState(false);
  const [payoutsBusy, setPayoutsBusy] = useState(false);
  const myId = useMe((m) => m.id);
  const { data: mine } = useCreator(myId);
  // "Email this to my subscribers": only with subscribers; starts at your saved default.
  const canEmail = (mine?.subscribers ?? 0) > 0;
  const [emailChoice, setEmailChoice] = useState<boolean | null>(null);
  const email = canEmail && (emailChoice ?? mine?.emailOnPublish ?? true);
  // Publish waits here while the video finishes uploading.

  if (!draft.clip) return null;
  const media = draft.clip;
  const list = toChapters(draft.marks, clip.duration, draft.intro);
  const current = chapterAt(list, clip.time);
  const paid = draft.access === 'paid';
  const reason = publishReason(draft.title, paid, payoutsReady);

  const submit = async () => {
    if (reason) {
      setWhy(reason);
      if (reason === 'Set up payouts first') setPayoutsSheet(true);
      return;
    }
    let published;
    // Publish at once. A finished upload is linked now; one still running finishes in the
    // background, and until then the recipe shows (to you) as a small, faded post with its
    // progress.
    const finished = useDraft.getState().upload?.id ?? undefined;
    try {
      setWhy('');
      published = await publish.mutateAsync({
        uploadId: finished,
        title: draft.title,
        description: draft.description,
        access: draft.access,
        serves: draft.serves,
        intro: draft.intro,
        media,
        chapters: list.map((c) => ({
          start: c.start,
          text: draft.text[c.key] ?? '',
          ingredients: parseIngredients(draft.ingredients[c.key] ?? ''),
        })),
      });
    } catch (e) {
      logEvent('error', 'publish', errorText(e));
      const signedOut = e instanceof Error && e.message === 'Sign in first';
      setWhy(
        signedOut ? 'Sign in to publish' : "Couldn't publish. Check your connection and try again.",
      );
      if (signedOut) router.push('/sign-in');
      return;
    }
    if (email) {
      // Sent by the server, once per recipe; a failure doesn't hold up publishing.
      notifySubscribers(published.id).catch((e: unknown) =>
        logEvent('error', 'notify', errorText(e)),
      );
    }
    const running = finished ? null : handOffUpload();
    if (running) finishUpload(published.id, running.uri, running.done, running.listen);
    draft.reset();
    haptic('success');
    // Land on Home: a finished recipe opens playing; one still uploading shows in the feed.
    router.dismissTo('/');
    if (!running) router.push(`/recipe/${published.id}`);
  };

  const input = 'font-body text-body text-text';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      <ScrollView keyboardShouldPersistTaps="handled">
        {/* Preview and chapter bar: tap to go back to chapters */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit chapters"
          onPress={() => router.back()}
          className="items-center gap-3 pt-2 pb-5">
          <View className="aspect-[9/16] w-[44%] overflow-hidden rounded-lg bg-secondary">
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
            className={input}
          />
        </View>
        <Divider />
        <View className="gap-1 px-5 py-3.5">
          <Text variant="label" tone="muted">
            Description
          </Text>
          <TextInput
            multiline
            value={draft.description}
            onChangeText={(description) => draft.set({ description })}
            placeholder="What makes it good, in a line or two"
            placeholderTextColor={placeholder}
            className={`${input} min-h-11`}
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
          loading={publish.isPending}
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
