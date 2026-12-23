import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** A list that comes a page at a time (`useFeed`, `useCreatorRecipes`, `useSearch`). */
type Paged = {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
};

/** Gets the next page, unless it's on its way or there isn't one. */
export const loadMore =
  ({ hasNextPage, isFetchingNextPage, fetchNextPage }: Paged) =>
  () => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  };

/** For a scroll view's `onScroll`: calls `more` from a screen and a half before the end. */
export const nearEnd =
  (more: () => void) =>
  ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { height } = e.layoutMeasurement;
    if (e.contentOffset.y + height * 2.5 >= e.contentSize.height) more();
  };
