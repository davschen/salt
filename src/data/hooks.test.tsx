import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import { queryClient, retry } from './cache';
import { useCreator, useRecipe, useSettleReport } from './hooks';
import { Gone } from './limit';
import { source } from './source';

const wrapper = ({ children }: PropsWithChildren) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

// Kept for a day, its timers would keep Jest open.
beforeEach(() => queryClient.clear());
afterAll(() => queryClient.clear());
afterEach(() => jest.restoreAllMocks());

it('doesn’t ask for a recipe without an id', async () => {
  const ask = jest.spyOn(source, 'getRecipe');
  await renderHook(() => useRecipe(''), { wrapper });
  expect(ask).not.toHaveBeenCalled();
});

it('is done once it’s saved, while the rest loads again behind it', async () => {
  jest.spyOn(queryClient, 'invalidateQueries').mockReturnValue(new Promise(() => {}));
  jest.spyOn(source, 'settleReport').mockResolvedValue(undefined as never);
  const { result } = await renderHook(() => useSettleReport(), { wrapper });
  await act(async () => result.current.mutate({} as never));
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(queryClient.invalidateQueries).toHaveBeenCalled();
});

it('asks once for what’s gone, and again after a lost connection', async () => {
  const gone = jest.spyOn(source, 'getCreator').mockRejectedValue(new Gone('No creator with id x'));
  const { result } = await renderHook(() => useCreator('x'), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(gone).toHaveBeenCalledTimes(1);

  expect(retry(0, new Error('Network request failed'))).toBe(true);
  expect(retry(3, new Error('Network request failed'))).toBe(false);
});
