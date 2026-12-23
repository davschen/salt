import type { ReactNode } from 'react';
import PagerView from 'react-native-pager-view';

/** The feed's vertical pager (native): one full-screen page per recipe, following your finger. */
export function FeedPager({
  onPage,
  children,
}: {
  onPage: (i: number) => void;
  children: ReactNode;
}) {
  return (
    <PagerView
      style={{ flex: 1 }}
      orientation="vertical"
      initialPage={0}
      overdrag
      onPageSelected={(e) => onPage(e.nativeEvent.position)}>
      {children}
    </PagerView>
  );
}
