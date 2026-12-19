import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { useUpdateRecipe, type Recipe } from '@/data';
import { Button, Divider, Sheet, Text } from '@/ui';

/** Edit a published recipe's title and description (your own recipes only). */
export function EditRecipeSheet({
  recipe,
  open,
  onClose,
}: {
  recipe: Recipe;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} label="Edit recipe">
      {open ? <Form recipe={recipe} onDone={onClose} /> : null}
    </Sheet>
  );
}

function Form({ recipe, onDone }: { recipe: Recipe; onDone: () => void }) {
  const update = useUpdateRecipe();
  const [title, setTitle] = useState(recipe.title);
  const [description, setDescription] = useState(recipe.description);
  const [why, setWhy] = useState('');
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;

  const save = () =>
    update.mutate(
      { id: recipe.id, title, description },
      {
        onSuccess: onDone,
        onError: () => setWhy("Couldn't save. Check your connection and try again."),
      },
    );

  return (
    <View className="gap-3 pt-1">
      <Text variant="heading" className="px-5">
        Edit recipe
      </Text>
      <View>
        <Divider />
        <View className="gap-1 px-5 py-3">
          <Text variant="label" tone="muted">
            Title
          </Text>
          <TextInput
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              setWhy('');
            }}
            maxLength={120}
            accessibilityLabel="Title"
            className="py-1 font-body text-body text-text"
          />
        </View>
        <Divider />
        <View className="gap-1 px-5 py-3">
          <Text variant="label" tone="muted">
            Description
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="What it is and why it's good"
            placeholderTextColor={placeholder}
            maxLength={500}
            multiline
            accessibilityLabel="Description"
            className="min-h-16 py-1 font-body text-body text-text"
          />
        </View>
        <Divider />
      </View>
      {why ? (
        <Text variant="label" tone="muted" className="px-5">
          {why}
        </Text>
      ) : null}
      <View className="px-5 pt-2">
        <Button
          label="Save"
          size="lg"
          disabled={!title.trim()}
          loading={update.isPending}
          onPressDisabled={() => setWhy('Add a title first')}
          onPress={save}
        />
      </View>
    </View>
  );
}
