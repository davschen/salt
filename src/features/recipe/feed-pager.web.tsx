import { Children, type ReactNode } from 'react';

/** The web preview has no native pager: just the recipe it opens on. */
export function FeedPager({
  first,
  children,
}: {
  first: number;
  onPage: (i: number) => void;
  onHold: () => void;
  onLet: () => void;
  onRest: () => void;
  still: boolean;
  children: ReactNode;
}) {
  return <>{Children.toArray(children)[first]}</>;
}
