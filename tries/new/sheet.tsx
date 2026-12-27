import { BottomSheet, RNHostView } from '@expo/ui';
import type { ReactNode } from 'react';
import { useEffect, useEffectEvent, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { TallSheetBody } from './sheet-body';
import { SheetGrabber } from './sheet-grabber';

/**
 * Bottom sheet (design system registry): the platform's own sheet (SwiftUI on iOS, Material on
 * Android) on the surface fill, with swipe-down and tap-outside to close. The grabber is ours
 * (the system's can't be moved): 36 by 5, 10 from the top edge, then 16 to the content.
 * `size="fit"` (default) sizes the sheet to its content; `size="tall"` opens at half height, can
 * be dragged to full, and scrolls its content (long lists: comments, ingredients and steps).
 */
export type SheetProps = {
  open: boolean;
  /** Called when the person closes it (swipe, tap outside, back); the parent sets `open` false. */
  onClose: () => void;
  /**
   * It has left the screen, however it was closed. Whatever else iOS has to open (another sheet, a browser, somebody
   * else's window) waits for this: while a sheet slides away it drops them without a word (2026-12-27).
   */
  onGone?: () => void;
  /** Spoken name of the sheet. */
  label: string;
  size?: 'fit' | 'tall';
  /** Of a tall sheet: what stays above and below its list as that scrolls; the lower one over the keyboard. */
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

export function Sheet({
  open,
  onClose,
  onGone,
  label,
  size = 'fit',
  header,
  footer,
  children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  // With the keyboard up there's no home indicator to clear: the last button sits 16 above it. iOS
  // counts the keyboard from 16 higher than it draws it (the owner's phone, 2026-12-23).
  const typing = useKeyboardUp();
  const ios = Platform.OS === 'ios';
  // As far from the last button to the sheet's edge as from its top to the title's letters: 37. An
  // iPhone with a home indicator already keeps 31 free below what we draw.
  const rest = ios ? (insets.bottom ? 6 : 20) : insets.bottom + 16;
  const bottom = typing ? (ios ? 32 : 16) : rest;
  const surface = useCSSVariable('--color-surface') as string | undefined;
  const tall = size === 'tall';

  return (
    <BottomSheet
      isPresented={open}
      onDismiss={onClose}
      contentPadding={0}
      containerColor={surface}
      showDragIndicator={false}
      snapPoints={tall ? ['half', 'full'] : undefined}>
      {onGone ? <Gone onGone={onGone} /> : null}
      {tall ? (
        <TallSheetBody
          label={label}
          {...{ header, footer }}
          // Under the list, or under what stays below it.
          bottom={footer ? bottom : ios ? rest : insets.bottom + 24}>
          {children}
        </TallSheetBody>
      ) : (
        <RNHostView matchContents={{ vertical: true }}>
          <View accessibilityLabel={label} className="bg-surface">
            <SheetGrabber />
            <View style={{ paddingBottom: bottom }}>{children}</View>
          </View>
        </RNHostView>
      )}
    </BottomSheet>
  );
}

/** What's in a sheet stays mounted until the system has taken the sheet away. */
function Gone({ onGone }: { onGone: () => void }) {
  const gone = useEffectEvent(onGone);
  useEffect(() => () => gone(), []);
  return null;
}

/** Whether the keyboard is showing (from as it starts to show on iOS, so layout moves with it). */
function useKeyboardUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setUp(true),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setUp(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return up;
}
