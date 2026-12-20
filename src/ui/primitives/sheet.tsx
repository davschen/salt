import { BottomSheet, RNHostView } from '@expo/ui';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { sheetFill } from './sheet-fill';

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
  /** Spoken name of the sheet. */
  label: string;
  size?: 'fit' | 'tall';
  children: ReactNode;
};

export function Sheet({ open, onClose, label, size = 'fit', children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const surface = useCSSVariable('--color-surface') as string | undefined;
  const tall = size === 'tall';

  return (
    <BottomSheet
      isPresented={open}
      onDismiss={onClose}
      contentPadding={0}
      containerColor={surface}
      showDragIndicator={false}
      modifiers={tall ? sheetFill : undefined}
      snapPoints={tall ? ['half', 'full'] : undefined}>
      <RNHostView matchContents={tall ? false : { vertical: true }}>
        <View accessibilityLabel={label} className={`bg-surface ${tall ? 'flex-1' : ''}`}>
          <View pointerEvents="none" className="items-center pt-2.5 pb-4">
            <View className="h-1.25 w-9 rounded-full bg-surface-strong" />
          </View>
          {tall ? (
            <ScrollView
              nestedScrollEnabled
              contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
              {children}
            </ScrollView>
          ) : (
            <View style={{ paddingBottom: insets.bottom + 16 }}>{children}</View>
          )}
        </View>
      </RNHostView>
    </BottomSheet>
  );
}
