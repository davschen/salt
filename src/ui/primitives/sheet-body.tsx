import { RNHostView } from '@expo/ui';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { SheetGrabber } from './sheet-grabber';

/** Android and web, a tall sheet's body: the grabber over a scrolling list (iOS: `.ios.tsx`). */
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
    <RNHostView matchContents={false}>
      <View accessibilityLabel={label} className="flex-1 bg-surface">
        <SheetGrabber />
        <ScrollView nestedScrollEnabled contentContainerStyle={{ paddingBottom: bottom }}>
          {children}
        </ScrollView>
      </View>
    </RNHostView>
  );
}
