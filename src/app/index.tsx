import { Lock, Play } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useAppearance, type AppearancePreference } from '@/lib/appearance';
import { opticalPadding } from '@/lib/optical';

/*
  Temporary atoms screen: shows every design token in place so the owner can review the
  design language on a real phone, in light and dark. Not a product screen; it will be
  replaced once the first real screen exists.
*/

const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const COLOR_TOKENS = [
  'background',
  'surface',
  'surface-sunken',
  'border',
  'text',
  'text-muted',
  'text-subtle',
  'accent',
  'accent-text',
  'success',
  'warning',
  'danger',
] as const;

const SWATCH_CLASS: Record<(typeof COLOR_TOKENS)[number], string> = {
  background: 'bg-background',
  surface: 'bg-surface',
  'surface-sunken': 'bg-surface-sunken',
  border: 'bg-border',
  text: 'bg-text',
  'text-muted': 'bg-text-muted',
  'text-subtle': 'bg-text-subtle',
  accent: 'bg-accent',
  'accent-text': 'bg-accent-text',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

// Button sizes from docs/design-system.md "Control sizing". Padding in points.
const BUTTON_MD_PADDING = 18;
const ICON_SIZE = 16;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text className="font-heading text-subheading text-text">{title}</Text>
      {children}
    </View>
  );
}

export default function AtomsScreen() {
  const [appearance, setAppearance] = useAppearance();
  const onAccent = useCSSVariable('--color-on-accent') as string;
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <ScrollView contentContainerClassName="gap-8 px-4 py-6">
        <View className="gap-1">
          <Text className="font-display text-display text-text">salt</Text>
          <Text className="font-body text-body text-text-muted">
            Design atoms preview. Not a real screen.
          </Text>
        </View>

        <Section title="Appearance">
          <View className="flex-row gap-1 self-start rounded-full bg-surface-sunken p-1">
            {APPEARANCE_OPTIONS.map((option) => {
              const selected = appearance === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setAppearance(option.value)}
                  className={`h-9 justify-center rounded-full px-3.5 ${selected ? 'bg-surface border border-border' : ''}`}>
                  <Text
                    className={`font-body-strong text-label ${selected ? 'text-text' : 'text-text-muted'}`}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Typography">
          <View className="gap-3">
            <Text className="font-display text-display text-text">Display</Text>
            <Text className="font-display text-title text-text">Crispy garlic chicken</Text>
            <Text className="font-heading text-heading text-text">Weeknight dinners</Text>
            <Text className="font-heading text-subheading text-text">{"Maria's kitchen"}</Text>
            <Text className="font-body text-body text-text">
              Chicken thighs, lots of garlic, lemon and fresh thyme. Crispy skin in one pan, ready
              in about twenty-five minutes.
            </Text>
            <Text className="font-body-strong text-body text-text">Body strong</Text>
            <Text className="font-body-strong text-label text-text-muted">Label</Text>
            <Text className="font-body text-caption text-text-subtle">25 min · 142 paid recipes</Text>
          </View>
        </Section>

        <Section title="Color">
          <View className="flex-row flex-wrap gap-3">
            {COLOR_TOKENS.map((token) => (
              <View key={token} className="w-[30%] gap-1">
                <View className={`h-12 rounded-md border border-border ${SWATCH_CLASS[token]}`} />
                <Text className="font-body text-caption text-text-subtle">{token}</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Buttons (pills)">
          <View className="gap-3">
            <View className="flex-row gap-2">
              <Pressable
                accessibilityRole="button"
                className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-accent active:bg-accent-pressed"
                style={{
                  paddingLeft: opticalPadding(BUTTON_MD_PADDING, ICON_SIZE),
                  paddingRight: BUTTON_MD_PADDING,
                }}>
                <Play size={ICON_SIZE} color={onAccent} />
                <Text className="font-body-strong text-body text-on-accent">Start cooking</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                className="h-11 flex-1 items-center justify-center rounded-full bg-surface-sunken px-4.5">
                <Text className="font-body-strong text-body text-text">Follow</Text>
              </Pressable>
            </View>
            <View className="flex-row items-center gap-2">
              <View className="h-9 items-center justify-center rounded-full bg-accent px-3.5">
                <Text className="font-body-strong text-label text-on-accent">Small</Text>
              </View>
              <View className="h-11 items-center justify-center rounded-full bg-accent px-4.5">
                <Text className="font-body-strong text-body text-on-accent">Medium</Text>
              </View>
              <View className="h-13 items-center justify-center rounded-full bg-accent px-5.5">
                <Text className="font-body-strong text-body text-on-accent">Large</Text>
              </View>
            </View>
            <View className="h-11 items-center justify-center self-start rounded-full border border-danger px-4.5">
              <Text className="font-body-strong text-body text-danger">Cancel subscription</Text>
            </View>
          </View>
        </Section>

        <Section title="Badge">
          <View
            className="h-6.5 flex-row items-center gap-1 self-start rounded-full bg-accent"
            style={{ paddingLeft: opticalPadding(10, 12), paddingRight: 10 }}>
            <Lock size={12} color={onAccent} />
            <Text className="font-body-strong text-badge text-on-accent">Paid</Text>
          </View>
        </Section>

        <Section title="Cards are flat">
          <View className="flex-row gap-3">
            <View className="flex-1 overflow-hidden rounded-lg border border-border bg-surface">
              <View className="h-24 bg-surface-sunken" />
              <View className="gap-0.5 p-3">
                <Text className="font-body-strong text-label text-text">Miso butter pasta</Text>
                <Text className="font-body text-caption text-text-subtle">15 min</Text>
              </View>
            </View>
            <View className="flex-1 overflow-hidden rounded-lg border border-border bg-surface">
              <View className="h-24 bg-surface-sunken" />
              <View className="gap-0.5 p-3">
                <Text className="font-body-strong text-label text-text">Charred corn salad</Text>
                <Text className="font-body text-caption text-text-subtle">Free · 10 min</Text>
              </View>
            </View>
          </View>
        </Section>

        <Section title="Radius">
          <View className="flex-row gap-3">
            {[
              ['sm', 'rounded-sm'],
              ['md', 'rounded-md'],
              ['lg', 'rounded-lg'],
              ['xl', 'rounded-xl'],
              ['full', 'rounded-full'],
            ].map(([name, cls]) => (
              <View key={name} className="items-center gap-1">
                <View className={`size-12 bg-surface-sunken border border-border ${cls}`} />
                <Text className="font-body text-caption text-text-subtle">{name}</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Spacing (base 4)">
          <View className="gap-2">
            {[
              ['1 · 4', 'w-1'],
              ['2 · 8', 'w-2'],
              ['3 · 12', 'w-3'],
              ['4 · 16', 'w-4'],
              ['6 · 24', 'w-6'],
              ['8 · 32', 'w-8'],
              ['12 · 48', 'w-12'],
              ['16 · 64', 'w-16'],
            ].map(([name, cls]) => (
              <View key={name} className="flex-row items-center gap-3">
                <View className={`h-3 rounded-sm bg-accent ${cls}`} />
                <Text className="font-body text-caption text-text-subtle">{name}</Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="Shadow means a layer">
          <View className="overflow-hidden rounded-xl border border-border bg-surface-sunken pt-6">
            <View className="rounded-t-xl bg-surface px-4 pb-6 pt-2.5 shadow-overlay">
              <View className="mb-3 h-1.25 w-9 self-center rounded-full bg-border" />
              <Text className="font-heading text-heading text-text">Ingredients</Text>
              <Text className="font-body text-body text-text-muted">
                500g chicken thighs · 1 head garlic · 1 lemon
              </Text>
            </View>
          </View>
          <Text className="font-body text-caption text-text-subtle">
            A bottom sheet floats, so it gets a shadow in light mode. In dark mode it has none.
          </Text>
        </Section>
      </ScrollView>
    </View>
  );
}
