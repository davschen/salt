import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { useAddComment, useComments, useMe } from '@/data';
import { timeAgo } from '@/lib/time';
import { useSignedIn } from '@/lib/use-signed-in';
import { Avatar, Button, Divider, Sheet, Text } from '@/ui';

export type CommentsSheetProps = {
  recipeId: string;
  open: boolean;
  onClose: () => void;
};

/** Comments sheet: every comment on the recipe, newest last, with a row to add your own. */
export function CommentsSheet({ recipeId, open, onClose }: CommentsSheetProps) {
  const { data: comments = [] } = useComments(recipeId);
  const add = useAddComment();
  const me = useMe();
  const guard = useSignedIn();
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [text, setText] = useState('');
  const count = comments.length;

  const post = () => {
    add.mutate({ recipeId, name: me.name, text });
    setText('');
  };

  return (
    <Sheet open={open} onClose={onClose} label="Comments">
      <View className="gap-1 px-5 pb-3">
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
        comments.map((c, i) => (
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
            </View>
          </View>
        ))
      )}
      <Divider />
      <View className="flex-row items-center gap-2 px-5 pt-3">
        <TextInput
          className="h-11 flex-1 rounded-full border border-surface-subtle bg-surface px-4 font-body text-body text-text"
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
