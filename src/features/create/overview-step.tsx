import { ArrowDown, ArrowUp, Film, Play, Scissors } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import type { Chapter } from '@/lib/chapters';
import type { Step } from '@/lib/steps';
import {
  haptic,
  Icon,
  Menu,
  OnVideo,
  StepPicture,
  StepRow,
  Text,
  Thumb,
  type MenuItem,
} from '@/ui';

import { useDraft } from './draft-store';
import { AddIngredient, IngredientRow, type Reveal } from './ingredient-row';
import { Said } from './said';
import { StepTimer } from './step-timer';

/**
 * A step to check: tap its picture to watch it, its words, timer or an ingredient to change them.
 * The ⋯ joins it to a neighbour or splits it. The intro is only its picture: what it says is the
 * recipe's description.
 */
export function OverviewStep({
  part,
  step,
  before,
  after,
  picture,
  hue,
  editable,
  editing,
  onEdit,
  onReveal,
  onRight,
  onOpen,
  onMerge,
}: {
  part: Chapter;
  step: Step;
  /** Its neighbours in the video. */
  before?: Chapter;
  after?: Chapter;
  picture: string | undefined;
  hue: number;
  /** Not while Salt is still finding steps: what's next to it isn't settled. */
  editable: boolean;
  /** The ingredient being changed, by its place in the step's list. */
  editing: number | null;
  onEdit: (line: number | null) => void;
  onReveal: Reveal;
  /** An ingredient was said to be right. */
  onRight: (wasGuess: boolean) => void;
  onOpen: (split: boolean) => void;
  /** Joins it to the one before (-1) or after (1). */
  onMerge: (by: -1 | 1) => void;
}) {
  const { describe, listIngredients, answer, setIntro, reworking } = useDraft();
  const busy = reworking.includes(step.id);
  const subtle = useCSSVariable('--color-text-subtle') as string | undefined;
  const intro = part.name === 'Intro';
  const mergeWith = (other: Chapter) =>
    other.name === 'Intro'
      ? 'Make this part of the intro'
      : `Merge with ${other.name.toLowerCase()}`;
  const items: MenuItem[] = [
    before
      ? {
          icon: before.name === 'Intro' ? Film : ArrowUp,
          symbol: before.name === 'Intro' ? 'film' : 'arrow.up',
          label: mergeWith(before),
          onPress: () => onMerge(-1),
        }
      : {
          icon: Film,
          symbol: 'film',
          label: intro ? 'This isn’t an intro' : 'This is an intro',
          onPress: () => setIntro(!intro),
        },
    ...(after
      ? [
          {
            icon: ArrowDown,
            symbol: 'arrow.down',
            label: mergeWith(after),
            onPress: () => onMerge(1),
          },
        ]
      : []),
    {
      icon: Scissors,
      symbol: 'scissors',
      label: intro ? 'Split the intro' : 'Split this step',
      onPress: () => onOpen(true),
    },
  ];
  const { ingredients } = step;

  return (
    <View className="gap-3 px-5 py-4">
      <View className="flex-row gap-3">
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
                <OnVideo>
                  <View className="absolute right-1 bottom-1 h-6 w-6 items-center justify-center rounded-full bg-scrim/60">
                    <Icon icon={Play} size={16} />
                  </View>
                </OnVideo>
              </StepPicture>
            </Pressable>
          }
          name={part.name}
          aside={
            <>
              {busy ? (
                <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
                  Salt is writing…
                </Text>
              ) : step.check && !step.touched ? (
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
                placeholder={busy ? '' : 'What happens in this step?'}
                placeholderTextColor={subtle}
                className="web:field-sizing-content font-body text-body text-text"
              />
              <StepTimer step={step} name={part.name} />
            </>
          )}
        </StepRow>
      </View>
      {intro ? null : (
        <View>
          {step.says && ingredients[step.says.line] ? (
            <View className="pb-3">
              <Said
                says={step.says}
                line={ingredients[step.says.line]}
                onAnswer={(use) => answer(step.id, use)}
              />
            </View>
          ) : null}
          {ingredients.map((line, i) => (
            <IngredientRow
              key={`${i}-${line.name}`}
              line={line}
              editing={editing === i}
              onEdit={(on) => onEdit(on ? i : null)}
              onReveal={onReveal}
              onChange={(next) => listIngredients(step.id, ingredients.toSpliced(i, 1, ...next))}
              onRight={onRight}
            />
          ))}
          <AddIngredient
            name={part.name}
            onReveal={onReveal}
            onAdd={(lines) =>
              listIngredients(step.id, [
                ...(useDraft.getState().steps.find((s) => s.id === step.id)?.ingredients ?? []),
                ...lines,
              ])
            }
          />
        </View>
      )}
    </View>
  );
}
