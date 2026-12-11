import { useQuery } from '@tanstack/react-query';

import { getCooks, getFeed } from './recipes';

export const useFeed = () => useQuery({ queryKey: ['feed'], queryFn: getFeed });

export const useCooks = (recipeId: string | null) =>
  useQuery({
    queryKey: ['cooks', recipeId],
    queryFn: () => getCooks(recipeId as string),
    enabled: recipeId !== null,
  });
