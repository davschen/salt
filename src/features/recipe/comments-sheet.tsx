import { useState } from 'react';
import { Trash2 } from 'lucide-react-native';
import { Alert, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { errorText, logEvent, useAddComment, useComments, useDeleteComment, useMe } from '@/data';
import { safetyItems } from '@/lib/safety-flow';
import { timeAgo } from '@/lib/time';
import { useSignedIn } from '@/lib/use-signed-in';
import { Avatar, Button, Divider, haptic, Menu, Sheet, Text } from '@/ui';

export type CommentsSheetProps = {
  recipeId: string;
  open: boolean;
  onClose: () => void;
};

/**
 * Comments sheet: every comment on the recipe, newest last, with a row to add your own. Your
 * own comments have a ⋯ to delete them (no editing).
 */
export function CommentsSheet({ recipeId, open, onClose }: CommentsSheetProps) {
  const { data: comments = [] } = useComments(recipeId);
  const add = useAddComment();
  const remove = useDeleteComment();
  const me = useMe();
  const guard = useSignedIn();
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [text, setText] = useState('');
  const count = comments.length;

  const post = () => {
    add.mutate({ recipeId, name: me.name, text });
    setText('');
  };

  const confirmDelete = (id: string) =>
    Alert.alert('Delete this comment?', 'It can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          haptic('warning');
          remove.mutate(id, {
            onError: (e) => {
              logEvent('error', 'comments', `delete failed: ${errorText(e)}`);
              Alert.alert('Couldn’t delete', 'Check your connection and try again.');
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
          {comments.map((c, i) => (
            <View key={c.id}>
              {i > 0 ? <Divider strength="subtle" /> : null}
              <View className="flex-row gap-3 px-5 py-3">
                <Avatar name={c.name} size="sm" />
                <View className="flex-1">
                  <View className="flex-row items-baseline gap-2">
                    <Text variant="label">{c.name}</Text>
                    <Text variant="caption" tone="subtle">
                      {timeAgo(c.at)}
                    </Text>
                  </View>
                  <Text>{c.text}</Text>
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
      <View className="flex-row items-center gap-2 px-5 pt-3">
        <TextInput
          className="min-h-11 flex-1 font-body text-body text-text"
          placeholder="Add a comment"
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
