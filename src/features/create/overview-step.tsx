import { ArrowDown, ArrowUp, Film, Scissors } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import type { Chapter } from '@/lib/chapters';
import type { Step } from '@/lib/steps';
import { haptic, Menu, StepPicture, StepRow, Text, Thumb, type MenuItem } from '@/ui';

import { useDraft } from './draft-store';
import { AddIngredient, IngredientRow } from './ingredient-row';
import { Said } from './said';
import { StepTimer } from './step-timer';

/**
 * A step to check: tap its picture to watch it, its words or an ingredient to change them. The ⋯
 * joins it to a neighbour or splits it. The intro is only its picture: what it says is the
 * recipe's description.
 */
export function OverviewStep({
  part,
  step,
  picture,
  hue,
  first,
  last,
  editable,
  onOpen,
  onMerge,
}: {
  part: Chapter;
  step: Step;
  picture: string | undefined;
  hue: number;
  /** The first of the video, and the last. */
  first: boolean;
  last: boolean;
  /** Not while Salt is still finding steps: what's next to it isn't settled. */
  editable: boolean;
  onOpen: (split: boolean) => void;
  /** Joins it to the one before (-1) or after (1). */
  onMerge: (by: -1 | 1) => void;
}) {
  const { describe, listIngredients, answer, setIntro } = useDraft();
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const intro = part.name === 'Intro';
  const items: MenuItem[] = [
    ...(first
      ? [
          {
            icon: Film,
            symbol: 'film',
            label: intro ? 'This isn’t an intro' : 'This is an intro',
            onPress: () => setIntro(!intro),
          },
        ]
      : [
          {
            icon: ArrowUp,
            symbol: 'arrow.up',
            label: 'Merge with step above',
            onPress: () => onMerge(-1),
          },
        ]),
    ...(last
      ? []
      : [
          {
            icon: ArrowDown,
            symbol: 'arrow.down',
            label: 'Merge with step below',
            onPress: () => onMerge(1),
          },
        ]),
    {
      icon: Scissors,
      symbol: 'scissors',
      label: intro ? 'Split the intro' : 'Split this step',
      onPress: () => onOpen(true),
    },
  ];

  return (
    <View className="flex-row gap-3 px-5 py-2.5">
      <StepRow
        picture={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Watch ${intro ? 'the intro' : part.name}`}
            onPress={() => {
              haptic('select');
              onOpen(false);
            }}>
            <StepPicture>
              <Thumb poster={picture} cacheKey={picture?.slice(-60)} hue={hue} />
            </StepPicture>
          </Pressable>
        }
        name={part.name}
        aside={
          <>
            {step.check && !step.touched ? (
              <Text variant="caption" tone="muted">
                Check this cut
              </Text>
            ) : null}
            {editable ? <Menu label={`${part.name} options`} items={items} /> : null}
          </>
        }>
        {intro ? (
          <Text tone="muted">Not a step in cook mode</Text>
        ) : (
          <>
            <TextInput
              multiline
              scrollEnabled={false}
              submitBehavior="blurAndSubmit"
              returnKeyType="done"
              accessibilityLabel={`${part.name}, what to do`}
              value={step.text}
              onChangeText={(text) => describe(step.id, text)}
              placeholder="What do you do in this step?"
              placeholderTextColor={subtle}
              className="web:field-sizing-content font-body text-body text-text"
            />
            {step.says && step.ingredients[step.says.line] ? (
              <Said
                says={step.says}
                line={step.ingredients[step.says.line]}
                onAnswer={(use) => answer(step.id, use)}
              />
            ) : null}
            <StepTimer step={step} name={part.name} />
            {step.ingredients.map((line, i) => (
              <IngredientRow
                key={`${i}-${line.name}`}
                line={line}
                onChange={(next) =>
                  listIngredients(step.id, step.ingredients.toSpliced(i, 1, ...next))
                }
              />
            ))}
            <AddIngredient
              onAdd={(lines) => listIngredients(step.id, [...step.ingredients, ...lines])}
            />
          </>
        )}
      </StepRow>
    </View>
  );
}
