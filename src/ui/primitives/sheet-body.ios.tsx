import { RNHostView } from '@expo/ui';
import { ScrollView, VStack } from '@expo/ui/swift-ui';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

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
  // Inside SwiftUI's scroll view our content isn't held to the sheet's width, so long lines ran
  // off the edge instead of wrapping: give it the sheet's width (the screen's, on a phone).
  const { width } = useWindowDimensions();
  return (
    <VStack spacing={0}>
      <RNHostView matchContents={{ vertical: true }}>
        <SheetGrabber />
      </RNHostView>
      <ScrollView>
        <RNHostView matchContents={{ vertical: true }}>
          <View
            accessibilityLabel={label}
            className="bg-surface"
            style={{ width, paddingBottom: bottom }}>
            {children}
          </View>
        </RNHostView>
      </ScrollView>
    </VStack>
  );
}
