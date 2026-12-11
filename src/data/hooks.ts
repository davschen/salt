import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getCooks, getFeed, publishRecipe } from './recipes';

export const useFeed = () => useQuery({ queryKey: ['feed'], queryFn: getFeed });

export const useCooks = (recipeId: string | null) =>
  useQuery({
    queryKey: ['cooks', recipeId],
    queryFn: () => getCooks(recipeId as string),
    enabled: recipeId !== null,
  });

export function usePublish() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: publishRecipe,
    onSuccess: () => client.invalidateQueries({ queryKey: ['feed'] }),
  });
}
