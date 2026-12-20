import { RNHostView } from '@expo/ui';
import { ScrollView, VStack } from '@expo/ui/swift-ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { SheetGrabber } from './sheet-grabber';

/**
 * iOS, a tall sheet's body: the grabber stays put above SwiftUI's own scroll view, which the
 * sheet works with (scroll, then drag the sheet at the top). A React Native scroll view inside
 * the native sheet lost its drags to the sheet and never scrolled.
 */
export function TallSheetBody({
  label,
  bottom,
  children,
}: {
  label: string;
  bottom: number;
  children: ReactNode;
}) {
  return (
    <VStack spacing={0}>
      <RNHostView matchContents={{ vertical: true }}>
        <SheetGrabber />
      </RNHostView>
      <ScrollView>
        <RNHostView matchContents={{ vertical: true }}>
          <View accessibilityLabel={label} className="bg-surface" style={{ paddingBottom: bottom }}>
            {children}
          </View>
        </RNHostView>
      </ScrollView>
    </VStack>
  );
}
