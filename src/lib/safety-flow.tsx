import { useRouter } from 'expo-router';
import { Ban, Flag } from 'lucide-react-native';
import { Alert, View } from 'react-native';
import { create } from 'zustand';

import { errorText, logEvent, useMe, type ReportKind } from '@/data';
import { Button, haptic, Text, toast, type MenuItem } from '@/ui';

import { go } from './recipe-layer';

/** What's being reported, and who made it (no id: a comment from before we kept it). */
export type About = { kind: ReportKind; id: string; who: { id?: string; name: string } };

/**
 * Reporting, from any ⋯: which thing, and whether the sheet is up. The sheet lives in the Safety
 * feature (SafetyFlow), mounted once at the root.
 */
export const useSafetyFlow = create<{
  about: About | null;
  open: boolean;
  report: (about: About) => void;
  close: () => void;
}>()((set) => ({
  about: null,
  open: false,
  report: (about) => set({ about, open: true }),
  close: () => set({ open: false }),
}));

const block = async (person: { id: string; name: string }, paying: boolean) => {
  try {
    await useMe.getState().block(person);
    haptic('warning');
    // Undo wouldn't bring back a subscription, so it isn't offered then.
    toast(
      `${person.name} blocked`,
      paying
        ? undefined
        : { label: 'Undo', onPress: () => void useMe.getState().unblock(person.id).catch(failed) },
    );
  } catch (e) {
    logEvent('error', 'safety', `block failed: ${errorText(e)}`);
    failed();
  }
};
const failed = () => toast('That didn’t work. Check your connection and try again');

/** Asks, then blocks someone. */
export function askToBlock(person: { id: string; name: string }, done?: () => void) {
  const { subscriptions, payoutsReady } = useMe.getState();
  const paying = subscriptions.includes(person.id);
  Alert.alert(
    `Block ${person.name}?`,
    [
      'You won’t see each other’s recipes, comments or page. They aren’t told.',
      paying && 'Your subscription ends now, with no refund, and you won’t be charged again.',
      payoutsReady && 'If they subscribe to you, that ends too.',
    ]
      .filter(Boolean)
      .join(' '),
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: () => {
          done?.();
          void block(person, paying || payoutsReady);
        },
      },
    ],
  );
}

/** The ⋯ on something that isn't yours. `before` runs first (closing a sheet it's in). */
export function safetyItems(
  about: About,
  guard: (action: () => void) => () => void,
  before?: () => void,
): MenuItem[] {
  const { kind, who } = about;
  const { id, name } = who;
  return [
    {
      icon: Flag,
      symbol: 'flag',
      label: `Report this ${kind}`,
      onPress: guard(() => {
        before?.();
        // iOS shows one sheet at a time: the one it's in has to be gone.
        setTimeout(() => useSafetyFlow.getState().report(about), before ? 500 : 0);
      }),
    },
    ...(id
      ? [
          {
            icon: Ban,
            symbol: 'nosign',
            label: `Block ${name}`,
            tone: 'danger' as const,
            onPress: guard(() => askToBlock({ id, name })),
          },
        ]
      : []),
  ];
}

/** In place of a page or recipe of someone you've blocked. */
export function BlockedNote({ name }: { name: string }) {
  const router = useRouter();
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
      <Text variant="subheading" className="text-center">
        {`You’ve blocked ${name}`}
      </Text>
      <Text tone="muted" className="text-center">
        Their recipes, comments and page are hidden from you, and yours from them.
      </Text>
      <Button
        label="See who you’ve blocked"
        variant="secondary"
        onPress={() => go(router, '/blocked')}
      />
    </View>
  );
}
