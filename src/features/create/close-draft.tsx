import { useFocusEffect, useRouter, type NativeStackNavigationOptions } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useCallback } from 'react';
import { BackHandler, Keyboard, View } from 'react-native';

import { useMe } from '@/data';
import { barItem } from '@/lib/native-header';
import { NativeIconButton, toast } from '@/ui';

import { closeDraft } from './draft-store';

/**
 * Leaving a new recipe before it's published is only ever the ✕: no swipe (the stack's options),
 * and Android's back does nothing. What you've done is kept as a draft, and a toast says so.
 */
export function useCloseDraft({
  glass,
  back = false,
  hidden = false,
  onClose,
  instead,
}: {
  /** Over video. */
  glass: boolean;
  /** The preview is open over it, and this shows through: it means back. */
  back?: boolean;
  /** Nothing but the video for now. */
  hidden?: boolean;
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
      <View style={{ opacity: hidden ? 0 : 1 }}>
        <NativeIconButton
          symbol={back ? 'chevron.backward' : 'xmark'}
          icon={back ? ChevronLeft : X}
          label="Close"
          dark={glass}
          onPress={close}
        />
      </View>,
    ),
  };
}
