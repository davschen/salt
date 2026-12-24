import { useRouter } from 'expo-router';
import { MessageCircle, User } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  errorText,
  logEvent,
  useMe,
  useReports,
  useSettleReport,
  useTakenDown,
  type Reported,
  type TakenDown,
} from '@/data';
import { timeAgo } from '@/lib/time';
import { ask, Button, Divider, Icon, Sheet, Text, Thumb, toast } from '@/ui';

const madeBy = ({ kind, by }: Reported) =>
  kind === 'person'
    ? 'Account'
    : `${{ recipe: 'Recipe', comment: 'Comment', photo: 'Photo' }[kind]} by ${by.name}`;
const titled = ({ kind, title }: Reported) => (kind === 'comment' ? `“${title}”` : title);

/**
 * /reports, for salt's owner only (the database gives nobody else anything): each reported thing
 * once, with its reports, to keep or take down.
 */
export function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const owner = useMe((m) => m.owner);
  const { data: list, isLoading, isError, refetch } = useReports(owner);
  const { data: down = [] } = useTakenDown(owner);
  const settle = useSettleReport();
  const [shown, setShown] = useState<Reported | null>(null);
  const [open, setOpen] = useState(false);

  const act = (thing: Reported, action: 'keep' | 'takeDown') => {
    const { kind, id } = thing;
    const failed = (e: Error) => {
      logEvent('error', 'safety', `${action} failed: ${errorText(e)}`);
      toast('That didn’t work. Check your connection and try again');
    };
    setOpen(false);
    settle.mutate(
      { kind, id, action },
      {
        onSuccess: () =>
          toast(
            action === 'keep'
              ? 'Kept. Report closed'
              : kind === 'person'
                ? 'Account suspended'
                : 'Taken down',
            {
              label: 'Undo',
              onPress: () => settle.mutate({ kind, id, action: 'undo' }, { onError: failed }),
            },
          ),
        onError: failed,
      },
    );
  };
  const askDown = (thing: Reported) => {
    const { kind, by } = thing;
    const person = kind === 'person';
    ask(
      person ? `Suspend ${by.name}?` : 'Take it down?',
      person
        ? 'Everything they posted is hidden, they can’t post, and their subscribers aren’t charged meanwhile.'
        : kind === 'recipe'
          ? `Nobody else sees it any more. ${by.name} sees that salt took it down, and why.`
          : 'Nobody else sees it any more.',
      [
        {
          label: person ? 'Suspend' : 'Take it down',
          loses: true,
          onPress: () => act(thing, 'takeDown'),
        },
      ],
    );
  };
  const askBack = (thing: TakenDown) => {
    const { kind, id, by } = thing;
    const person = kind === 'person';
    ask(
      person ? `Bring ${by.name} back?` : 'Put it back?',
      person
        ? 'Everything they posted shows again, they can post, and their subscribers are charged again.'
        : 'Everyone can see it again.',
      [
        {
          label: person ? 'Bring back' : 'Put it back',
          onPress: () =>
            settle.mutate(
              { kind, id, action: 'restore' },
              {
                onSuccess: () => toast(person ? `${by.name} is back` : 'It’s back'),
                onError: (e) => {
                  logEvent('error', 'safety', `restore failed: ${errorText(e)}`);
                  toast('That didn’t work. Check your connection and try again');
                },
              },
            ),
        },
      ],
    );
  };
  const see = ({ kind, id, recipeId }: Reported) => {
    setOpen(false);
    router.push(kind === 'person' ? `/creator/${id}` : `/recipe/${recipeId}`);
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <Divider />
        {isError ? (
          <View className="items-start gap-3 px-5 pt-5">
            <Text tone="muted">Couldn’t load the reports.</Text>
            <Button size="sm" variant="secondary" label="Try again" onPress={() => refetch()} />
          </View>
        ) : list?.length ? (
          list.map((thing, i) => {
            const count = thing.reports.length;
            return (
              <Fragment key={`${thing.kind}-${thing.id}`}>
                {i ? <Divider strength="subtle" /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${titled(thing)}. ${madeBy(thing)}. ${count === 1 ? '1 report' : `${count} reports`}: ${thing.reports[0]?.reason}`}
                  onPress={() => {
                    setShown(thing);
                    setOpen(true);
                  }}
                  className="flex-row items-start gap-3.5 px-5 py-4">
                  <Picture thing={thing} />
                  <View className="flex-1 gap-1">
                    <Text variant="body-strong" numberOfLines={2}>
                      {titled(thing)}
                    </Text>
                    <Text variant="caption" tone="subtle">
                      {`${madeBy(thing)} · ${timeAgo(thing.at)}`}
                    </Text>
                    <Text variant="label">
                      {`${count === 1 ? '1 report' : `${count} reports`} · ${thing.reports[0]?.reason}`}
                    </Text>
                  </View>
                </Pressable>
              </Fragment>
            );
          })
        ) : isLoading ? null : (
          <Text tone="muted" className="px-5 pt-5">
            Nothing to look at. New reports show up here.
          </Text>
        )}
        {down.length ? (
          <>
            {/* Under what's still open: what you've already decided. */}
            <Divider />
            <Text variant="label" tone="muted" className="px-5 pt-7 pb-1">
              Taken down
            </Text>
            {down.map((thing, i) => (
              <Fragment key={`${thing.kind}-${thing.id}`}>
                {i ? <Divider strength="subtle" /> : null}
                <View className="flex-row items-center gap-3.5 px-5 py-4">
                  <Picture thing={thing} />
                  <View className="flex-1 gap-1">
                    <Text variant="body-strong" numberOfLines={2}>
                      {titled(thing)}
                    </Text>
                    <Text variant="caption" tone="subtle">
                      {`${madeBy(thing)} · ${thing.reports[0]?.reason ?? ''} · ${timeAgo(thing.settledAt)}`}
                    </Text>
                  </View>
                  <Button
                    size="sm"
                    variant="secondary"
                    label={thing.kind === 'person' ? 'Bring back' : 'Put back'}
                    accessibilityLabel={`${thing.kind === 'person' ? 'Bring back' : 'Put back'} ${titled(thing)}`}
                    onPress={() => askBack(thing)}
                  />
                </View>
              </Fragment>
            ))}
          </>
        ) : null}
      </ScrollView>

      <Sheet open={open} onClose={() => setOpen(false)} label="Report" size="tall">
        {shown ? (
          <View>
            <View className="gap-1 px-5 pb-3">
              <Text variant="subheading">{titled(shown)}</Text>
              <Text variant="caption" tone="subtle">
                {`${madeBy(shown)} · ${timeAgo(shown.at)}`}
              </Text>
            </View>
            <Divider />
            {shown.reports.map((r, i) => (
              <Fragment key={i}>
                {i ? <Divider strength="subtle" /> : null}
                <View className="px-5 py-3">
                  <Text variant="body-strong">{r.reason}</Text>
                  <Text variant="caption" tone="subtle">
                    {`${r.by} · ${timeAgo(r.at)}`}
                  </Text>
                  {r.note ? (
                    <Text tone="muted" className="pt-1">
                      {r.note}
                    </Text>
                  ) : null}
                </View>
              </Fragment>
            ))}
            <Divider />
            <View className="gap-2.5 px-5 pt-4">
              <Button
                size="lg"
                variant="secondary"
                label={
                  shown.kind === 'person'
                    ? 'See their page'
                    : `See the ${shown.kind === 'photo' ? 'recipe' : shown.kind}`
                }
                onPress={() => see(shown)}
              />
              <Button
                size="lg"
                variant="danger"
                label={shown.kind === 'person' ? 'Suspend account' : 'Take it down'}
                onPress={() => askDown(shown)}
              />
              <Button size="lg" label="Keep it" onPress={() => act(shown, 'keep')} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

/** A recipe's still, the photo, or what kind of thing it is. */
function Picture({ thing }: { thing: Reported }) {
  return (
    <View className="h-20 w-16 items-center justify-center overflow-hidden rounded-sm bg-secondary">
      {thing.kind === 'recipe' || thing.kind === 'photo' ? (
        <Thumb poster={thing.poster} />
      ) : (
        <Icon icon={thing.kind === 'comment' ? MessageCircle : User} />
      )}
    </View>
  );
}
