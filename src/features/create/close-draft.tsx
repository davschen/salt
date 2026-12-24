import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useRouter,
  type NativeStackNavigationOptions,
} from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { BackHandler, Keyboard, View } from 'react-native';

import { useMe } from '@/data';
import { barItem } from '@/lib/native-header';
import { NativeIconButton, toast } from '@/ui';

import { closeDraft, useDraft } from './draft-store';

/**
 * Leaving a new recipe before it's published is only ever the ✕: no swipe, and Android's back does
 * nothing. A draft you opened again also goes back to Profile with iPhone's swipe, like any page. What
 * you've done is kept as a draft either way, and a toast says so.
 */
export function useCloseDraft({
  glass,
  back = false,
  hidden = false,
  onClose,
  instead,
  returning = false,
  swipe = false,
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
  /** Opened again, from Profile: a draft, or a posted recipe. */
  returning?: boolean;
  /** iPhone's own swipe back works now, and does what the ✕ does. */
  swipe?: boolean;
}): NativeStackNavigationOptions {
  const router = useRouter();
  const myId = useMe((m) => m.id);
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => back.remove();
    }, []),
  );
  // iPhone's swipe belongs to the whole new recipe, which is one page of the stack around it.
  const outer = useNavigation().getParent();
  const focused = useIsFocused();
  useEffect(() => {
    outer?.setOptions({ gestureEnabled: Boolean(swipe) && focused });
  }, [outer, swipe, focused]);

  /** It has been closed by a button, which saw to the rest. */
  const closed = useRef(false);
  const keep = () => {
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
  };
  const gone = useEffectEvent(keep);
  // Swiped away: kept once the page has really gone, so a swipe you let go of changes nothing.
  // Published, there's nothing left in it.
  useEffect(() => {
    if (!returning) return;
    return () => {
      const { clip, preparing } = useDraft.getState();
      if (!closed.current && (clip || preparing)) gone();
    };
  }, [returning]);
  const close = () => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    onClose?.();
    if (instead) return instead();
    closed.current = true;
    keep();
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
