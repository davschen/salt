import { Pressable, View } from 'react-native';

import type { Comment } from '@/data';
import type { Write } from '@/lib/comments-sheet';
import { Avatar, Button, LockedWords, Text } from '@/ui';

/** Its creator's: an answer, or a word of their own. Of a locked one only that is known. */
const byCreator = (c: Comment, creatorId: string) => Boolean(c.locked) || c.userId === creatorId;
const asks = (c: Comment) => c.text.includes('?');
const newest = (list: Comment[]) =>
  list.reduce<Comment | undefined>((a, b) => (a && a.at >= b.at ? a : b), undefined);

/**
 * The one to show of a step's comments: its creator's newest, else the newest. To the creator the newest
 * question they haven't answered comes first (`answer`).
 */
export function shownOf(comments: Comment[], creatorId: string, mine: boolean) {
  const theirs = comments.filter((c) => byCreator(c, creatorId));
  const open = newest(
    comments.filter(
      (c) =>
        !c.replyTo &&
        !byCreator(c, creatorId) &&
        asks(c) &&
        !theirs.some((t) => t.replyTo === c.id),
    ),
  );
  if (mine && open) return { comment: open, answer: true };
  return { comment: (mine ? undefined : newest(theirs)) ?? newest(comments), answer: false };
}

/** "Dana answered", "Mina asked", or only who it is. */
function whoSays(c: Comment, creatorId: string) {
  const [first] = c.name.split(' ');
  if (byCreator(c, creatorId)) return c.replyTo || c.locked ? `${first} answered` : c.name;
  return asks(c) ? `${first} asked` : c.name;
}

/** What people say about a step, under its ingredients: how many, a way to ask, and the one that helps most. */
export function Talk({
  comments,
  creatorId,
  mine,
  mayWrite,
  onOpen,
  onSubscribe,
}: {
  /** On this step. */
  comments: Comment[];
  creatorId: string;
  /** Your own recipe. */
  mine: boolean;
  /** On a paid recipe only who can watch it writes. */
  mayWrite: boolean;
  /** The step's comments; `write`: ready to type, a new one or an answer to one. */
  onOpen: (write?: Write) => void;
  onSubscribe: () => void;
}) {
  const { comment, answer } = shownOf(comments, creatorId, mine);
  const { length } = comments;
  const who = comment && whoSays(comment, creatorId);
  return (
    <View>
      <View className="min-h-5 flex-row items-center justify-between">
        <Text variant="label" tone="muted" accessibilityRole="header">
          {length ? `${length} ${length === 1 ? 'comment' : 'comments'}` : 'Comments'}
        </Text>
        {mayWrite ? (
          // Its words end where the amounts do.
          <Button
            size="sm"
            variant="tertiary"
            label={mine ? 'Add a tip' : 'Ask about this step'}
            className="-my-2 -mr-3.5"
            onPress={() => onOpen('new')}
          />
        ) : null}
      </View>
      {comment ? (
        <View className="mt-2 flex-row items-center overflow-hidden rounded-[16px] border border-surface-subtle bg-surface">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              comment.locked ? `${who}. Subscribe to read it` : `${who}. ${comment.text}`
            }
            accessibilityHint="Opens this step’s comments"
            onPress={() => onOpen()}
            className="flex-1 flex-row items-start gap-2.5 p-3">
            <Avatar name={comment.name} photo={comment.photo} size="card" />
            <View className="flex-1 gap-0.5">
              <Text variant="caption" tone="subtle" numberOfLines={1}>
                {who}
              </Text>
              {comment.locked ? (
                <LockedWords className="w-9/10" />
              ) : (
                <Text numberOfLines={2}>{comment.text}</Text>
              )}
            </View>
          </Pressable>
          {comment.locked || answer ? (
            <Button
              size="sm"
              height={32}
              hitSlop={6}
              variant="secondary"
              label={answer ? 'Answer' : 'Subscribe'}
              className="mr-3"
              onPress={answer ? () => onOpen({ answer: comment.id }) : onSubscribe}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
