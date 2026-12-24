import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useRouter } from 'expo-router';
import { Trash2, X } from 'lucide-react-native';
import { Platform, Pressable, TextInput, View, type TextStyle } from 'react-native';
import { useCSSVariable } from 'uniwind';

import {
  canWatch,
  errorText,
  logEvent,
  useAddComment,
  useComments,
  useDeleteComment,
  useMe,
  useRecipe,
  type Comment,
} from '@/data';
import { safetyItems } from '@/lib/safety-flow';
import { timeAgo } from '@/lib/time';
import { useSignedIn } from '@/lib/use-signed-in';
import { ask, Avatar, Button, Divider, haptic, IconButton, Menu, Sheet, Text } from '@/ui';

export type CommentsSheetProps = {
  recipeId: string;
  /** The one a notification is about, pointed out. */
  point?: string;
  /** Only what's about one step, and what you write is: its number, and the moment of the video to keep. */
  step?: { number: number; moment: number };
  /** Plays the moment a comment is about. None: its step is only said. */
  onMoment?: (moment: number) => void;
  open: boolean;
  onClose: () => void;
};

/**
 * Comments sheet: every comment on the recipe, or on one of its steps, newest last, each with its replies
 * under it (its creator's first), and a row to add your own. Your own comments have a ⋯ to delete them (no
 * editing). A creator's answer on a paid recipe is for subscribers: everyone else sees that there is one.
 */
export function CommentsSheet({
  recipeId,
  point,
  step,
  onMoment,
  open,
  onClose,
}: CommentsSheetProps) {
  const router = useRouter();
  const { data: all = [] } = useComments(recipeId);
  const comments = step ? all.filter((c) => c.step === step.number) : all;
  const { data: recipe } = useRecipe(recipeId);
  const add = useAddComment();
  const remove = useDeleteComment();
  const me = useMe();
  const guard = useSignedIn();
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [text, setText] = useState('');
  /** Here, since a toast would be under the sheet. */
  const [why, setWhy] = useState('');
  const [answering, setAnswering] = useState<Comment | null>(null);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  // Answering someone goes straight to typing.
  useEffect(() => {
    if (answering) field.current?.focus();
  }, [answering]);
  const count = comments.length;
  const creator = recipe?.creator;
  // On a paid recipe's steps only who can watch them writes.
  const mayWrite = !(step ?? answering?.step) || !recipe || canWatch(recipe, me);
  const subscribe = guard(() => {
    onClose();
    if (creator) router.push(`/subscribe/${creator.id}?recipe=${recipeId}`);
  });

  const post = () => {
    add.mutate({ recipeId, name: me.name, text, replyTo: answering?.id, moment: step?.moment });
    setText('');
    setAnswering(null);
  };

  const confirmDelete = (id: string) =>
    ask('Delete this comment?', 'It can’t be undone.', [
      {
        ...{ label: 'Delete', loses: true },
        onPress: () => {
          haptic('warning');
          setWhy('');
          remove.mutate(id, {
            onError: (e) => {
              logEvent('error', 'comments', `delete failed: ${errorText(e)}`);
              setWhy('Couldn’t delete that. Check your connection and try again');
            },
          });
        },
      },
    ]);

  return (
    <Sheet open={open} onClose={onClose} label="Comments" size="tall">
      <View className="gap-1.5 px-5 pb-3">
        <Text variant="subheading">{title(count, step?.number)}</Text>
      </View>
      <Divider />
      {count === 0 ? (
        <Text tone="muted" className="px-5 py-4">
          {step
            ? 'Nothing about this step yet. Ask a question, or share a tip.'
            : 'No comments yet. Say something nice.'}
        </Text>
      ) : (
        // 8 more above the first comment and below the last, so the list sits off its dividers.
        <View className="py-2">
          {threads(comments, creator?.id).map(({ comment: c, reply }, i) => (
            <View key={c.id}>
              {i > 0 && !reply ? <Divider strength="subtle" /> : null}
              <View
                className={`flex-row gap-3 py-3 pr-5 ${reply ? 'pl-16' : 'pl-5'} ${c.id === point ? 'bg-surface-subtle' : ''}`}>
                <Avatar name={c.name} size="sm" />
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text variant="label">
                      {c.locked ? `${c.name.split(' ')[0]} answered` : c.name}
                    </Text>
                    <Text variant="caption" tone="subtle">
                      {timeAgo(c.at)}
                    </Text>
                    {/* An answer is about what it answers. */}
                    {!step && !reply && c.step ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Step ${c.step}, play it`}
                        disabled={!onMoment || c.moment === undefined}
                        hitSlop={{ top: 6, bottom: 6, left: 8, right: 16 }}
                        className="-my-1.5 min-h-8 justify-center"
                        onPress={() => {
                          onClose();
                          onMoment?.(c.moment!);
                        }}>
                        <Text variant="caption" className="font-label underline">
                          {`Step ${c.step}`}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {c.locked ? (
                    <>
                      {/* Made up: the answer's own words aren't on this phone. */}
                      <Text
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        aria-hidden
                        numberOfLines={1}
                        style={BLURRED}>
                        Let it rest a little longer than you think, then
                      </Text>
                      <Button
                        size="sm"
                        label="Subscribe to read it"
                        className="mt-2.5 self-start"
                        onPress={subscribe}
                      />
                    </>
                  ) : (
                    <Text>{c.text}</Text>
                  )}
                  {c.locked ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Reply to ${c.name}`}
                      hitSlop={{ top: 4, bottom: 8, left: 12, right: 20 }}
                      onPress={guard(() => setAnswering(c))}
                      className="-mb-1.5 min-h-8 justify-center self-start">
                      <Text variant="label" tone="muted">
                        Reply
                      </Text>
                    </Pressable>
                  )}
                </View>
                {me.signedIn && c.userId === me.id ? (
                  <Menu
                    variant="plain"
                    label="Comment options"
                    items={[
                      {
                        icon: Trash2,
                        symbol: 'trash',
                        label: 'Delete comment',
                        tone: 'danger',
                        onPress: () => confirmDelete(c.id),
                      },
                    ]}
                  />
                ) : (
                  <Menu
                    variant="plain"
                    label={`Options for ${c.name}’s comment`}
                    items={safetyItems(
                      { kind: 'comment', id: c.id, who: { id: c.userId, name: c.name } },
                      guard,
                      onClose,
                    )}
                  />
                )}
              </View>
            </View>
          ))}
        </View>
      )}
      <Divider />
      {why ? (
        <Text variant="label" tone="muted" role="alert" className="px-5 pt-3">
          {why}
        </Text>
      ) : null}
      {answering ? (
        <>
          <View className="flex-row items-center justify-between pt-2 pr-3 pb-2 pl-5">
            <Text variant="label" tone="muted" numberOfLines={1} className="flex-1">
              {`Replying to ${answering.name}`}
            </Text>
            <IconButton icon={X} label="Don’t reply" onPress={() => setAnswering(null)} />
          </View>
          <Divider rows />
        </>
      ) : null}
      {mayWrite ? (
        <View className="flex-row items-center gap-2 px-5 pt-3">
          <TextInput
            ref={field}
            className="min-h-11 flex-1 font-body text-body text-text"
            placeholder={answering ? 'Add a reply' : step ? 'Ask, or share a tip' : 'Add a comment'}
            placeholderTextColor={placeholder}
            maxLength={300}
            value={text}
            onChangeText={setText}
          />
          <Button
            size="sm"
            label="Post"
            disabled={!text.trim()}
            onPressDisabled={() => {}}
            onPress={guard(post)}
          />
        </View>
      ) : (
        <View className="flex-row items-center gap-3 px-5 pt-3">
          <Text tone="muted" className="flex-1">
            Subscribers can ask and answer about a step
          </Text>
          <Button size="sm" label="Subscribe" onPress={subscribe} />
        </View>
      )}
    </Sheet>
  );
}

/** Unreadable, and clearly words. */
const BLURRED = (
  Platform.OS === 'web' ? { filter: 'blur(5px)' } : { filter: [{ blur: 5 }] }
) as TextStyle;

function title(count: number, step: number | undefined) {
  const comments = count === 1 ? '1 comment' : `${count || 'No'} comments`;
  if (step !== undefined) return count ? `${comments} on step ${step}` : `Step ${step}`;
  return count ? comments : 'Comments';
}

/** Each comment, then its replies, the creator's first; a reply whose comment is gone stands by itself. */
function threads(comments: Comment[], creatorId: string | undefined) {
  const ids = new Set(comments.map((c) => c.id));
  const theirs = (c: Comment) => Boolean(c.locked || (creatorId && c.userId === creatorId));
  const replies = (id: string) =>
    comments.filter((c) => c.replyTo === id).sort((a, b) => Number(theirs(b)) - Number(theirs(a)));
  return comments
    .filter((c) => !c.replyTo || !ids.has(c.replyTo))
    .flatMap((c) => [
      { comment: c, reply: false },
      ...replies(c.id).map((r) => ({ comment: r, reply: true })),
    ]);
}
