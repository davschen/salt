import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Recipe } from '@/data';
import { timecode, type Chapter as Part } from '@/lib/chapters';
import { amount } from '@/lib/ingredients';
import { Divider, IconButton, Sheet, Text } from '@/ui';

/**
 * The whole recipe in words, from cook mode: description and credit, servings (scales every
 * amount), all ingredients, and the steps. The step you're on is highlighted; tapping another
 * goes to it.
 */
export function RecipeSheet({
  recipe,
  parts,
  current,
  open,
  onClose,
  onPick,
}: {
  recipe: Recipe;
  parts: Part[];
  current: number;
  open: boolean;
  onClose: () => void;
  /** Go to this part (an index into `parts`). */
  onPick: (part: number) => void;
}) {
  const [serves, setServes] = useState(recipe.serves);
  const factor = serves / recipe.serves;
  const ingredients = recipe.chapters.flatMap((c) => c.ingredients);
  return (
    <Sheet open={open} onClose={onClose} label="Recipe" size="tall">
      <View className="gap-3 px-5 pb-4">
        <View className="gap-1.5">
          <Text variant="subheading">{recipe.title}</Text>
          {recipe.description ? <Text tone="muted">{recipe.description}</Text> : null}
          {recipe.credit ? (
            <Text variant="caption" tone="muted">
              {recipe.credit}
            </Text>
          ) : null}
        </View>
        <View className="flex-row items-center gap-3">
          <Text variant="label" tone="muted" className="flex-1">
            Serves
          </Text>
          <IconButton
            icon={Minus}
            label="Fewer servings"
            variant="secondary"
            iconSize={16}
            disabled={serves <= 1}
            onPress={() => setServes(Math.max(1, serves - 1))}
          />
          <Text variant="body-strong" className="w-6 text-center">
            {serves}
          </Text>
          <IconButton
            icon={Plus}
            label="More servings"
            variant="secondary"
            iconSize={16}
            onPress={() => setServes(serves + 1)}
          />
        </View>
      </View>

      {ingredients.length ? (
        <>
          <Divider />
          <Text variant="label" tone="muted" className="px-5 pt-4 pb-1">
            Ingredients
          </Text>
          {ingredients.map((ing, i) => (
            <View key={i}>
              {i > 0 ? <Divider strength="subtle" /> : null}
              <View className="flex-row gap-3 px-5 py-3">
                <Text tone="muted" className="w-22">
                  {amount(ing, factor)}
                </Text>
                <Text className="flex-1">{ing.name}</Text>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <Divider />
      <Text variant="label" tone="muted" className="px-5 pt-4 pb-1">
        Steps
      </Text>
      {parts.map((p, i) => (
        <Pressable
          key={p.key}
          accessibilityRole="button"
          accessibilityLabel={`Go to ${p.name}`}
          accessibilityState={{ selected: i === current }}
          onPress={() => onPick(i)}
          className={`flex-row gap-3 px-5 py-3.5 ${i === current ? 'bg-background-subtle' : ''}`}>
          <Text variant="label" tone={i === current ? 'text' : 'muted'} className="w-14">
            {timecode(p.start)}
          </Text>
          <View className="flex-1 gap-0.5">
            <Text variant="label" tone="muted">
              {p.name}
            </Text>
            <Text>{recipe.chapters[p.index]?.text}</Text>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}
