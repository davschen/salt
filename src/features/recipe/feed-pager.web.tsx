import { Children, type ReactNode } from 'react';

/** The web preview has no native pager: just the first recipe. */
export function FeedPager({
  children,
}: {
  onPage: (i: number) => void;
  still: boolean;
  children: ReactNode;
}) {
  return <>{Children.toArray(children)[0]}</>;
}
