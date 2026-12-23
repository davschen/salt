import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react';
import PagerView from 'react-native-pager-view';

export type MonthPagerHandle = { go: (page: number) => void };
export type MonthPagerProps = {
  initialPage: number;
  height: number;
  onPage: (page: number) => void;
  children: ReactNode[];
};

/** Months side by side, swiped under your finger, one page at a time (the native pager). */
export const MonthPager = forwardRef<MonthPagerHandle, MonthPagerProps>(function MonthPager(
  { initialPage, height, onPage, children },
  ref,
) {
  const pager = useRef<PagerView>(null);
  useImperativeHandle(ref, () => ({ go: (page) => pager.current?.setPage(page) }));
  return (
    <PagerView
      ref={pager}
      style={{ height }}
      initialPage={initialPage}
      onPageSelected={(e) => onPage(e.nativeEvent.position)}>
      {children}
    </PagerView>
  );
});
