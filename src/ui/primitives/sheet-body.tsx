import { RNHostView } from '@expo/ui';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { SheetGrabber } from './sheet-grabber';

/** Android and web, a tall sheet's body: the grabber over a scrolling list (iOS: `.ios.tsx`). */
export function TallSheetBody({
  label,
  bottom,
  header,
  footer,
  children,
}: {
  label: string;
  bottom: number;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <RNHostView matchContents={false}>
      <View accessibilityLabel={label} className="flex-1 bg-surface">
        <SheetGrabber />
        {header}
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          className="flex-1"
          contentContainerStyle={{ paddingBottom: footer ? 0 : bottom }}>
          {children}
        </ScrollView>
        {footer ? <View style={{ paddingBottom: bottom }}>{footer}</View> : null}
      </View>
    </RNHostView>
  );
}
