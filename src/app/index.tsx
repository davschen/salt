import {
  Bookmark,
  CookingPot,
  Heart,
  Lock,
  LockOpen,
  Plus,
  Search,
  Sparkles,
  VolumeX,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppearance, type AppearancePreference } from '@/lib/appearance';
import { Avatar, Badge, Button, Divider, Icon, IconButton, Text, type IconSize } from '@/ui';

/*
  Temporary design-library preview, so the owner can check the library on a real phone in light
  and dark before feature screens use it. Replaced by the tab shell in the next step.
*/

const APPEARANCE: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const ICON_SIZES: IconSize[] = [16, 20, 24, 28];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-4 px-5 py-6">
      <Text variant="label" tone="muted">
        {title}
      </Text>
      {children}
    </View>
  );
}

export default function LibraryPreview() {
  const insets = useSafeAreaInsets();
  const [appearance, setAppearance] = useAppearance();
  const [liked, setLiked] = useState(false);
  const [note, setNote] = useState('');

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40 }}>
      <View className="gap-1 px-5 pb-4">
        <Text variant="wordmark">salt</Text>
        <Text variant="caption" tone="subtle">
          Design library preview
        </Text>
      </View>

      <View className="flex-row gap-2 px-5 pb-6">
        {APPEARANCE.map((o) => (
          <Button
            key={o.value}
            label={o.label}
            size="sm"
            variant={appearance === o.value ? 'primary' : 'secondary'}
            onPress={() => setAppearance(o.value)}
          />
        ))}
      </View>
      <Divider />

      <Section title="Type">
        <Text variant="display">Make the next one</Text>
        <Text variant="title">Crispy garlic chicken</Text>
        <Text variant="heading">Heading</Text>
        <Text variant="subheading">Subheading</Text>
        <Text variant="body">Body: salt the thighs, crisp them skin-down in a cold pan.</Text>
        <Text variant="body" tone="muted">
          Body muted
        </Text>
        <Text variant="label">Label</Text>
        <Text variant="caption" tone="subtle">
          Caption · 2 days ago
        </Text>
      </Section>
      <Divider />

      <Section title="Icons: 16, 20, 24, 28 (stroke scales)">
        <View className="flex-row items-end gap-6">
          {ICON_SIZES.map((s) => (
            <View key={s} className="items-center gap-2">
              <Icon icon={Heart} size={s} />
              <Text variant="caption" tone="subtle">
                {s}
              </Text>
            </View>
          ))}
        </View>
        <View className="flex-row items-center gap-5">
          <Pressable onPress={() => setLiked((v) => !v)} accessibilityRole="button">
            <Icon icon={Heart} size={28} filled={liked} />
          </Pressable>
          <Icon icon={CookingPot} size={28} />
          <Icon icon={Bookmark} size={28} />
          <Text variant="caption" tone="subtle">
            Tap the heart: on fills, never thickens
          </Text>
        </View>
      </Section>
      <Divider />

      <Section title="Buttons">
        <View className="flex-row flex-wrap items-center gap-2">
          <Button label="Small" size="sm" />
          <Button label="Medium" size="md" />
          <Button label="Large" size="lg" />
        </View>
        <View className="flex-row flex-wrap items-center gap-2">
          <Button label="Follow" size="sm" variant="secondary" />
          <Button label="New recipe" size="md" icon={Plus} />
          <Button
            label="Next"
            size="md"
            disabled
            onPressDisabled={() => setNote('Describe Step 2 first')}
          />
        </View>
        {note ? (
          <Text variant="caption" tone="muted">
            {note}
          </Text>
        ) : (
          <Text variant="caption" tone="subtle">
            Tap the disabled Next button
          </Text>
        )}
      </Section>
      <Divider />

      <Section title="Icon buttons">
        <View className="flex-row items-center gap-3">
          <IconButton icon={Plus} label="New recipe" iconSize={24} />
          <IconButton icon={Search} label="Search" iconSize={24} />
          <IconButton icon={Plus} label="Add" variant="secondary" />
        </View>
      </Section>
      <Divider />

      <Section title="On media: glass badges and buttons">
        <View className="h-40 justify-end rounded-lg bg-action-strong p-3">
          <View className="flex-row items-end justify-between">
            <View className="flex-row gap-1.5">
              <Badge label="Paid" icon={Lock} />
              <Badge label="Pick" icon={Sparkles} />
              <Badge label="Free" tone="dark" icon={LockOpen} />
            </View>
            <IconButton icon={VolumeX} label="Unmute" variant="glass" />
          </View>
        </View>
        <Text variant="caption" tone="subtle">
          Stand-in for video. Pick will use the salt mark.
        </Text>
      </Section>
      <Divider />

      <Section title="Avatars">
        <View className="flex-row items-end gap-3">
          <Avatar name="Maria's kitchen" size="xs" />
          <Avatar name="Maria's kitchen" size="sm" />
          <Avatar name="Maria's kitchen" size="md" />
          <Avatar name="Maria's kitchen" size="lg" />
          <Avatar name="Maria's kitchen" size="xl" />
        </View>
      </Section>
    </ScrollView>
  );
}
