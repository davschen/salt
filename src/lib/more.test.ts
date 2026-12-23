/// <reference types="jest" />
import { loadMore, nearEnd } from './more';

const list = (over = {}) => ({
  ...{ hasNextPage: true, isFetchingNextPage: false, fetchNextPage: jest.fn(async () => {}) },
  ...over,
});
const at = (y: number) =>
  ({
    nativeEvent: {
      ...{ contentOffset: { x: 0, y }, contentSize: { width: 1, height: 5000 } },
      layoutMeasurement: { width: 1, height: 800 },
    },
  }) as Parameters<ReturnType<typeof nearEnd>>[0];

describe('lists that come a page at a time', () => {
  it('asks for a page once, and not past the last', () => {
    const more = list();
    loadMore(more)();
    expect(more.fetchNextPage).toHaveBeenCalledTimes(1);
    for (const no of [list({ isFetchingNextPage: true }), list({ hasNextPage: false })]) {
      loadMore(no)();
      expect(no.fetchNextPage).not.toHaveBeenCalled();
    }
  });
  it('asks before you reach the end', () => {
    const more = jest.fn();
    nearEnd(more)(at(1000));
    expect(more).not.toHaveBeenCalled();
    nearEnd(more)(at(3100));
    expect(more).toHaveBeenCalled();
  });
});
