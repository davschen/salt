import { View } from 'react-native';

import { Text } from './text';

/** "olive oil" → "Olive oil": how an ingredient's name shows everywhere. */
export const sentenceCase = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** An ingredient in a list: its name, and its amount on the right, a little heavier. */
export function IngredientLine({
  name,
  amount,
  quiet = false,
  note,
}: {
  name: string;
  amount: string;
  /** The amount isn't certain, or there's none. */
  quiet?: boolean;
  /** Small, after the name ("Step 2"). */
  note?: string;
}) {
  return (
    <View className="min-h-11 flex-row items-center gap-3 py-2">
      <View className="flex-1 flex-row flex-wrap items-baseline gap-x-2">
        <Text>{sentenceCase(name)}</Text>
        {note ? (
          <Text variant="caption" tone="subtle">
            {note}
          </Text>
        ) : null}
      </View>
      {amount ? (
        <Text variant="label" tone={quiet ? 'subtle' : 'text'}>
          {amount}
        </Text>
      ) : null}
    </View>
  );
}
