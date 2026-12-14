import { BottomSheet, RNHostView } from '@expo/ui';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

/**
 * Bottom sheet (design system registry): the platform's own sheet (SwiftUI on iOS, Material on
 * Android) on the surface fill, with the system grabber, swipe-down and tap-outside to close.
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
      snapPoints={tall ? ['half', 'full'] : undefined}>
      <RNHostView matchContents={tall ? false : { vertical: true }}>
        <View accessibilityLabel={label} className={`bg-surface pt-6 ${tall ? 'flex-1' : ''}`}>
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
