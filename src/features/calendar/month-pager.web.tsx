import { forwardRef, useImperativeHandle, useState } from 'react';

import type { MonthPagerHandle, MonthPagerProps } from './month-pager';

/** The web preview has no native pager: the current page only (Today still works). */
export const MonthPager = forwardRef<MonthPagerHandle, MonthPagerProps>(function MonthPager(
  { initialPage, onPage, children },
  ref,
) {
  const [page, setPage] = useState(initialPage);
  useImperativeHandle(ref, () => ({
    go: (p) => {
      setPage(p);
      onPage(p);
    },
  }));
  return <>{children[page]}</>;
});
