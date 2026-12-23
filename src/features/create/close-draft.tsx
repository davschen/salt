import { useFocusEffect, useRouter, type NativeStackNavigationOptions } from 'expo-router';
import { X } from 'lucide-react-native';
import { useCallback, type ReactElement } from 'react';
import { BackHandler, Keyboard, Platform } from 'react-native';

import { useMe } from '@/data';
import { IconButton, toast } from '@/ui';

import { closeDraft } from './draft-store';

/**
 * A header button of our own, 44 tall like the system's. iOS puts them on a glass of its own (a
 * light ring round Next, and light under a light ✕), so that's turned off: the ✕ is dark on ours.
 */
export const barItem = (side: 'Left' | 'Right', element: ReactElement) =>
  Platform.OS === 'ios'
    ? {
        [`unstable_header${side}Items`]: () => [
          { type: 'custom', element, hidesSharedBackground: true },
        ],
      }
    : { [`header${side}`]: () => element };

/**
 * Leaving a new recipe before it's published is only ever the ✕: no swipe (the stack's options),
 * and Android's back does nothing. What you've done is kept as a draft, and a toast says so.
 */
export function useCloseDraft({
  glass,
  onClose,
  instead,
}: {
  /** Over video. */
  glass: boolean;
  onClose?: () => void;
  /** Closing something that isn't a draft (a posted recipe): this, and nothing else. */
  instead?: () => void;
}): NativeStackNavigationOptions {
  const router = useRouter();
  const myId = useMe((m) => m.id);
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => back.remove();
    }, []),
  );
  const close = () => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    onClose?.();
    if (instead) return instead();
    closeDraft(myId).then(
      ({ kept, again }) => {
        if (!kept) return;
        // Opened from Profile, you're back there already.
        if (again) toast('Draft saved');
        else
          toast('Draft saved in your profile', {
            label: 'View',
            onPress: () => router.navigate('/profile'),
          });
      },
      () => toast('Couldn’t save the draft'),
    );
    router.back();
  };
  return {
    headerBackVisible: false,
    ...barItem(
      'Left',
      <IconButton
        icon={X}
        label="Close"
        variant={glass ? 'glass' : 'secondary'}
        bar
        onPress={close}
      />,
    ),
  };
}
