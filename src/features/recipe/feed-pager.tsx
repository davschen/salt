import type { ReactNode } from 'react';
import PagerView from 'react-native-pager-view';

/** The feed's vertical pager (native): one full-screen page per recipe, following your finger. */
export function FeedPager({
  first,
  onPage,
  still,
  children,
}: {
  /** The page it opens on. */
  first: number;
  /** Swipes don't turn the page for now. */
  still: boolean;
  onPage: (i: number) => void;
  children: ReactNode;
}) {
  return (
    <PagerView
      style={{ flex: 1 }}
      orientation="vertical"
      initialPage={first}
      overdrag
      scrollEnabled={!still}
      onPageSelected={(e) => onPage(e.nativeEvent.position)}>
      {children}
    </PagerView>
  );
}
