import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { Check } from 'lucide-react-native';
import { useContext, useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe } from '@/data';
import { useDrafts } from '@/lib/drafts';
import { ingredientLine } from '@/lib/ingredients';
import { waiting, type Step } from '@/lib/steps';
import { Button, Divider, Icon, Text } from '@/ui';

import { useCloseDraft } from './close-draft';
import { useDraft } from './draft-store';
import { framesOf } from './split-for-me';

/** What the server reads at most (`MAX_RECIPE`). */
const MOST = 10_000;

const TROUBLE = {
  failed: 'That didn’t go through. Your recipe is still here.',
  'not-recipe': 'That doesn’t look like a recipe. Check it, or skip this.',
};

/**
 * New recipe, step 2: paste or write the recipe, and salt makes the steps. They appear as they're
 * read, then the video's chapters open with them filled in. Skip goes straight to the video.
 */
export function RecipeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const header = useContext(HeaderHeightContext) ?? 0;
  const { recipe, reading, steps, leftover, setRecipe, readRecipe, stopReading, skipRecipe } =
    useDraft();
  const options = useCloseDraft({ glass: false });
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const signedIn = useMe((m) => m.signedIn);
  const [why, setWhy] = useState('');
  const written = waiting(steps);
  // Opened from Profile: carry on with that draft.
  const { draft: draftId } = useLocalSearchParams<{ draft?: string }>();
  useEffect(() => {
    const saved = useDrafts.getState().drafts.find((d) => d.id === draftId);
    if (saved) useDraft.getState().resume(saved);
  }, [draftId]);
  // Ahead of time: the video's small frames are ready once the recipe is written.
  const clip = useDraft((d) => d.clip);
  useEffect(() => {
    if (clip?.uri) void framesOf(clip.uri, clip.duration).catch(() => undefined);
  }, [clip]);
  const busy = reading === 'reading';
  const done = reading === 'done';

  const trouble = why || (reading === 'failed' || reading === 'not-recipe' ? TROUBLE[reading] : '');

  // Replaced, not pushed: the ✕ on the next screen closes the whole recipe.
  const go = () => router.replace('/create/chapters');
  useEffect(() => {
    if (!done) return;
    // Long enough to see that the last step has landed, or to read the line.
    const id = setTimeout(() => router.replace('/create/chapters'), written.length ? 1000 : 3000);
    return () => clearTimeout(id);
  }, [done, router, written.length]);

  return (
    <KeyboardAvoidingView
      // The header above isn't part of this view, so the keyboard's height is measured past it.
      keyboardVerticalOffset={header}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      <Stack.Screen options={options} />
      {busy || done ? (
        <ScrollView contentContainerClassName="pt-3 pb-6" accessibilityLiveRegion="polite">
          <Text variant="heading" className="px-5 pb-4">
            {done && !written.length
              ? 'Got your ingredients. We’ll find the steps in your video.'
              : 'Making steps'}
          </Text>
          {written.map((step, i) => (
            <ReadStep key={step.id} step={step} number={i + 1} />
          ))}
          {leftover.length ? (
            <>
              <Divider />
              <Text tone="muted" className="px-5 py-3.5">
                {leftover.map((l) => ingredientLine(l)).join(', ')}
              </Text>
            </>
          ) : null}
        </ScrollView>
      ) : (
        <View className="flex-1 px-5 pt-3">
          <Text variant="heading" accessibilityRole="header">
            Paste or write your recipe
          </Text>
          <TextInput
            accessibilityLabel="Your recipe"
            value={recipe}
            onChangeText={(v) => {
              setWhy('');
              setRecipe(v);
            }}
            multiline
            maxLength={MOST}
            placeholder="Rough notes or your Instagram caption work too."
            placeholderTextColor={placeholder}
            textAlignVertical="top"
            className="mt-3 flex-1 font-body text-body text-text"
          />
          {trouble ? (
            <Text tone="danger" className="pt-2" accessibilityLiveRegion="polite">
              {trouble}
            </Text>
          ) : null}
        </View>
      )}
      <View className="flex-row gap-2 px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        {busy ? (
          <Button
            size="lg"
            label="Stop"
            variant="secondary"
            className="flex-1"
            onPress={stopReading}
          />
        ) : done ? (
          <Button size="lg" label="Next" className="flex-1" onPress={go} />
        ) : (
          <>
            <Button
              size="lg"
              label="Skip"
              variant="secondary"
              onPress={() => {
                skipRecipe();
                go();
              }}
            />
            <Button
              size="lg"
              label={reading === 'failed' ? 'Try again' : 'Make steps'}
              className="flex-1"
              disabled={!recipe.trim()}
              onPressDisabled={() => setWhy('Paste or write something first, or skip this.')}
              onPress={() => {
                Keyboard.dismiss();
                if (signedIn) void readRecipe();
                else router.push('/sign-in');
              }}
            />
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function ReadStep({ step, number }: { step: Step; number: number }) {
  return (
    <>
      <Divider />
      <View className="flex-row gap-3 px-5 py-3.5">
        <View className="flex-1 gap-0.5">
          <Text variant="label" tone="muted">{`Step ${number}`}</Text>
          <Text>{step.text}</Text>
          {step.ingredients.length ? (
            <Text variant="caption" tone="muted">
              {step.ingredients.map((l) => ingredientLine(l)).join(', ')}
            </Text>
          ) : null}
        </View>
        <Icon icon={Check} size={20} tone="muted" />
      </View>
    </>
  );
}
