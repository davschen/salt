import type { ReactNode } from 'react';
import PagerView from 'react-native-pager-view';

/** The feed's vertical pager (native): one full-screen page per recipe, following your finger. */
export function FeedPager({
  first,
  onPage,
  onRest,
  still,
  children,
}: {
  /** The page it opens on. */
  first: number;
  /** Swipes don't turn the page for now. */
  still: boolean;
  /** Halfway to another page. Hardly do anything here: it's still moving, and it snags. */
  onPage: (i: number) => void;
  /** It has stopped, or a finger takes it on from here. */
  onRest: () => void;
  children: ReactNode;
}) {
  return (
    <PagerView
      style={{ flex: 1 }}
      orientation="vertical"
      initialPage={first}
      overdrag
      scrollEnabled={!still}
      onPageSelected={(e) => onPage(e.nativeEvent.position)}
      onPageScrollStateChanged={(e) => {
        if (e.nativeEvent.pageScrollState !== 'settling') onRest();
      }}>
      {children}
    </PagerView>
  );
}
