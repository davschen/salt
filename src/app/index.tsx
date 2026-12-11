import { Lock, Play } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useAppearance, type AppearancePreference } from '@/lib/appearance';
import { opticalPadding, serifInset } from '@/lib/optical';

/*
  Temporary atoms screen: mirrors the "Atoms" boards on the design canvas so the owner can
  review the design language on a real phone, in light and dark. Not a product screen; it
  will be replaced once the first real screen exists.
*/

const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// Serif sizes from global.css, for the optical left inset.
const DISPLAY_SIZE = 68;
const TITLE_SIZE = 44;
const WORDMARK_SIZE = 32;

// Button sizes from docs/design-system.md "Control sizing". Padding in points.
const BUTTON_MD_PADDING = 20;
const ICON_SIZE = 16;

const BORDER_ROWS = [
  {
    name: 'Background',
    fill: 'bg-background',
    subtle: 'bg-background-subtle',
    strong: 'bg-background-strong',
    ring: 'border-background-subtle',
    ink: 'text-text',
  },
  {
    name: 'Surface',
    fill: 'bg-surface',
    subtle: 'bg-surface-subtle',
    strong: 'bg-surface-strong',
    ring: 'border-surface-subtle',
    ink: 'text-text',
  },
  {
    name: 'Secondary',
    fill: 'bg-secondary',
    subtle: 'bg-secondary-subtle',
    strong: 'bg-secondary-strong',
    ring: 'border-secondary-subtle',
    ink: 'text-on-secondary',
  },
  {
    name: 'Action',
    fill: 'bg-action',
    subtle: 'bg-action-subtle',
    strong: 'bg-action-strong',
    ring: 'border-action-subtle',
    ink: 'text-on-action',
  },
] as const;

/** Full-bleed divider between sections: cancels the screen's horizontal padding. */
function SectionDivider() {
  return <View className="-mx-5 h-px bg-background-strong" />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text className="font-heading text-subheading text-text">{title}</Text>
      {children}
    </View>
  );
}

function Button({
  label,
  size,
  variant,
}: {
  label: string;
  size: 'sm' | 'md' | 'lg';
  variant: 'action' | 'secondary';
}) {
  const box = { sm: 'h-9 px-3.5', md: 'h-12 px-5', lg: 'h-14 px-6' }[size];
  const fill =
    variant === 'action'
      ? 'bg-action border-action-subtle'
      : 'bg-secondary border-secondary-subtle';
  const ink = variant === 'action' ? 'text-on-action' : 'text-on-secondary';
  return (
    <View className={`items-center justify-center rounded-full border ${box} ${fill}`}>
      <Text className={`font-button ${size === 'sm' ? 'text-label' : 'text-body'} ${ink}`}>
        {label}
      </Text>
    </View>
  );
}

function RecipeCard({ name, meta }: { name: string; meta: string }) {
  return (
    <View className="flex-1 overflow-hidden rounded-lg border border-surface-subtle bg-surface">
      <View className="h-23 bg-secondary" />
      <View className="h-px bg-surface-subtle" />
      <View className="gap-0.5 p-3">
        <Text className="font-label text-label text-text">{name}</Text>
        <Text className="font-body text-caption text-text-subtle">{meta}</Text>
      </View>
    </View>
  );
}

export default function AtomsScreen() {
  const [appearance, setAppearance] = useAppearance();
  const onAction = useCSSVariable('--color-on-action') as string;
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <ScrollView contentContainerClassName="gap-8 px-5 pt-6 pb-10">
        <View className="flex-row items-baseline justify-between">
          <Text
            className="font-display text-wordmark text-text"
            style={{ marginLeft: serifInset(WORDMARK_SIZE) }}>
            salt
          </Text>
          <Text className="font-body text-caption text-text-subtle">Atoms preview</Text>
        </View>

        {/* Recipe hero */}
        <View className="gap-5">
          <View className="h-55 justify-end rounded-lg border border-secondary-subtle bg-secondary p-3">
            <View
              className="h-6.5 flex-row items-center gap-1 self-start rounded-full border border-action-subtle bg-action"
              style={{ paddingLeft: opticalPadding(10, 12), paddingRight: 10 }}>
              <Lock size={12} color={onAction} />
              <Text className="font-label text-badge text-on-action">Paid</Text>
            </View>
          </View>
          <View className="gap-3">
            <Text className="font-label text-label text-text-muted">{"Maria's kitchen"}</Text>
            <Text
              className="font-display text-display uppercase text-text"
              style={{ marginLeft: serifInset(DISPLAY_SIZE) }}>
              Crispy garlic chicken
            </Text>
            <Text className="font-body text-body text-text-muted">
              Chicken thighs, lots of garlic, lemon and fresh thyme. Crispy skin in one pan.
            </Text>
            <Text className="font-body text-caption text-text-subtle">
              25 min · 142 paid recipes
            </Text>
          </View>
          <View className="flex-row gap-2">
            <Pressable
              accessibilityRole="button"
              className="h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-action-subtle bg-action"
              style={{
                paddingLeft: opticalPadding(BUTTON_MD_PADDING, ICON_SIZE),
                paddingRight: BUTTON_MD_PADDING,
              }}>
              <Play size={ICON_SIZE} color={onAction} />
              <Text className="font-button text-body text-on-action">Start cooking</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              className="h-12 flex-1 items-center justify-center rounded-full border border-secondary-subtle bg-secondary px-5">
              <Text className="font-button text-body text-on-secondary">Follow</Text>
            </Pressable>
          </View>
        </View>

        <SectionDivider />

        <Section title="Appearance">
          <View className="flex-row gap-1 self-start rounded-full border border-secondary-subtle bg-secondary p-1">
            {APPEARANCE_OPTIONS.map((option) => {
              const selected = appearance === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setAppearance(option.value)}
                  className={`h-9 justify-center rounded-full border px-3.5 ${selected ? 'border-surface-subtle bg-surface' : 'border-transparent'}`}>
                  <Text
                    className={`font-button text-label ${selected ? 'text-text' : 'text-text-muted'}`}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <SectionDivider />

        <Section title="Typography">
          <Text
            className="font-display text-display uppercase text-text"
            style={{ marginLeft: serifInset(DISPLAY_SIZE) }}>
            Display
          </Text>
          <Text
            className="font-display text-title uppercase text-text"
            style={{ marginLeft: serifInset(TITLE_SIZE) }}>
            Title serif
          </Text>
          <Text className="font-heading text-heading text-text">Weeknight dinners</Text>
          <Text className="font-heading text-subheading text-text">{"Maria's kitchen"}</Text>
          <Text className="font-body text-body text-text">
            Chicken thighs, lots of garlic, lemon and fresh thyme. Crispy skin in one pan, ready in
            about twenty-five minutes.
          </Text>
          <Text className="font-body-strong text-body text-text">Body strong</Text>
          <Text className="font-label text-label text-text-muted">Label</Text>
          <Text className="font-body text-caption text-text-subtle">Caption · 25 min</Text>
        </Section>

        <SectionDivider />

        <Section title="Buttons">
          <View className="flex-row items-center gap-2">
            <Button label="Small" size="sm" variant="action" />
            <Button label="Medium" size="md" variant="action" />
            <Button label="Large" size="lg" variant="action" />
          </View>
          <View className="flex-row items-center gap-2">
            <Button label="Small" size="sm" variant="secondary" />
            <Button label="Medium" size="md" variant="secondary" />
            <Button label="Large" size="lg" variant="secondary" />
          </View>
          <View className="h-12 items-center justify-center self-start rounded-full border border-danger px-5">
            <Text className="font-button text-body text-danger">Cancel subscription</Text>
          </View>
        </Section>

        <SectionDivider />

        <Section title="Borders">
          <Text className="font-body text-caption text-text-subtle">
            Each fill has a barely-there border and a divider-strength border.
          </Text>
          {BORDER_ROWS.map((row) => (
            <View
              key={row.name}
              className={`overflow-hidden rounded-lg border ${row.ring} ${row.fill}`}>
              <Text className={`px-4 py-3 font-label text-label ${row.ink}`}>{row.name}</Text>
              <View className={`h-px ${row.subtle}`} />
              <Text className={`px-4 py-2.5 font-body text-caption ${row.ink}`}>Subtle</Text>
              <View className={`h-px ${row.strong}`} />
              <Text className={`px-4 py-2.5 font-body text-caption ${row.ink}`}>Strong</Text>
            </View>
          ))}
        </Section>

        <SectionDivider />

        <Section title="Dividers">
          <Text className="font-body text-caption text-text-subtle">
            Always edge to edge of their container. Pad the rows, never the divider.
          </Text>
          <View className="overflow-hidden rounded-lg border border-surface-subtle bg-surface">
            {['Ingredients', 'Steps', 'Comments'].map((label, i) => (
              <View key={label}>
                {i > 0 && <View className="h-px bg-surface-strong" />}
                <View className="flex-row justify-between px-4 py-3.5">
                  <Text className="font-body text-body text-text">{label}</Text>
                  <Text className="font-body text-caption text-text-subtle">{[8, 6, 24][i]}</Text>
                </View>
              </View>
            ))}
          </View>
          <Text className="font-body text-caption text-text-subtle">
            List in a card: strong dividers on surface.
          </Text>
          <View className="overflow-hidden rounded-lg border border-surface-subtle bg-surface">
            {['500g chicken thighs', '1 head garlic', '1 lemon'].map((label, i) => (
              <View key={label}>
                {i > 0 && <View className="h-px bg-surface-subtle" />}
                <Text className="px-4 py-3.5 font-body text-body text-text">{label}</Text>
              </View>
            ))}
          </View>
          <Text className="font-body text-caption text-text-subtle">
            Quieter list: subtle dividers on surface.
          </Text>
        </Section>

        <SectionDivider />

        <Section title="Cards and sheet">
          <View className="flex-row gap-3">
            <RecipeCard name="Miso butter pasta" meta="15 min" />
            <RecipeCard name="Charred corn salad" meta="Free · 10 min" />
          </View>
          <View className="overflow-hidden rounded-xl border border-secondary-subtle bg-secondary pt-6">
            <View className="rounded-t-xl border-t border-surface-subtle bg-surface pt-2.5 shadow-overlay">
              <View className="mb-3 h-1.25 w-9 self-center rounded-full bg-surface-strong" />
              <Text className="px-4 pb-3 font-heading text-heading text-text">Ingredients</Text>
              <View className="h-px bg-surface-strong" />
              <Text className="px-4 pb-5 pt-3.5 font-body text-body text-text-muted">
                500g chicken thighs · 1 head garlic · 1 lemon
              </Text>
            </View>
          </View>
          <Text className="font-body text-caption text-text-subtle">
            A bottom sheet floats, so it gets a shadow in light mode. Flat cards never do.
          </Text>
        </Section>
      </ScrollView>
    </View>
  );
}
