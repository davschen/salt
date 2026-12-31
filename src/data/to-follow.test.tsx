/// <reference types="jest" />
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { queryClient } from './cache';
import { useCreatorsToFollow } from './hooks';
import { useMe } from './me';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
afterEach(() => queryClient.clear());

it('has who you follow last, and someone you follow from the list stays where they are', async () => {
  useMe.setState({ following: ['c-maria'] });
  const { result } = await renderHook(() => useCreatorsToFollow(), { wrapper });
  await waitFor(() => expect(result.current.data?.length).toBeGreaterThan(0));
  const ids = () => result.current.data!.map((c) => c.creator.id);
  const before = ids();
  expect(before.at(-1)).toBe('c-maria');
  await act(async () => useMe.setState({ following: ['c-maria', before[0]] }));
  expect(ids()).toEqual(before);
  expect(result.current.data![0].recipes).toBeGreaterThan(0);
});
