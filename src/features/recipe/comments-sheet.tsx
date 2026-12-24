import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Trash2, X } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import {
  errorText,
  logEvent,
  useAddComment,
  useComments,
  useDeleteComment,
  useMe,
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
  open: boolean;
  onClose: () => void;
};

/**
 * Comments sheet: every comment on the recipe, newest last, each with its replies under it, and
 * a row to add your own. Your
 * own comments have a ⋯ to delete them (no editing).
 */
export function CommentsSheet({ recipeId, point, open, onClose }: CommentsSheetProps) {
  const { data: comments = [] } = useComments(recipeId);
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

  const post = () => {
    add.mutate({ recipeId, name: me.name, text, replyTo: answering?.id });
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
        <Text variant="subheading">
          {count === 0 ? 'Comments' : count === 1 ? '1 comment' : `${count} comments`}
        </Text>
      </View>
      <Divider />
      {count === 0 ? (
        <Text tone="muted" className="px-5 py-4">
          No comments yet. Say something nice.
        </Text>
      ) : (
        // 8 more above the first comment and below the last, so the list sits off its dividers.
        <View className="py-2">
          {threads(comments).map(({ comment: c, reply }, i) => (
            <View key={c.id}>
              {i > 0 && !reply ? <Divider strength="subtle" /> : null}
              <View
                className={`flex-row gap-3 py-3 pr-5 ${reply ? 'pl-16' : 'pl-5'} ${c.id === point ? 'bg-surface-subtle' : ''}`}>
                <Avatar name={c.name} size="sm" />
                <View className="flex-1">
                  <View className="flex-row items-baseline gap-2">
                    <Text variant="label">{c.name}</Text>
                    <Text variant="caption" tone="subtle">
                      {timeAgo(c.at)}
                    </Text>
                  </View>
                  {/* Until its own look is built. */}
                  <Text tone={c.locked ? 'muted' : undefined}>
                    {c.locked ? 'Answered. Subscribe to read it.' : c.text}
                  </Text>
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
        <View className="flex-row items-center justify-between pt-2 pr-3 pl-5">
          <Text variant="label" tone="muted" numberOfLines={1} className="flex-1">
            {`Replying to ${answering.name}`}
          </Text>
          <IconButton icon={X} label="Don’t reply" onPress={() => setAnswering(null)} />
        </View>
      ) : null}
      <View className="flex-row items-center gap-2 px-5 pt-3">
        <TextInput
          ref={field}
          className="min-h-11 flex-1 font-body text-body text-text"
          placeholder={answering ? 'Add a reply' : 'Add a comment'}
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
    </Sheet>
  );
}

/** Each comment, then its replies; a reply whose comment is gone stands by itself. */
function threads(comments: Comment[]) {
  const ids = new Set(comments.map((c) => c.id));
  const replies = (id: string) => comments.filter((c) => c.replyTo === id);
  return comments
    .filter((c) => !c.replyTo || !ids.has(c.replyTo))
    .flatMap((c) => [
      { comment: c, reply: false },
      ...replies(c.id).map((r) => ({ comment: r, reply: true })),
    ]);
}
