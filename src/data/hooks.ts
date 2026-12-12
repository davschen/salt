import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  addComment,
  getComments,
  getCooks,
  getCreator,
  getCreatorRecipes,
  getFeed,
  getRecipe,
  getRecipes,
  markCooked,
  publishRecipe,
  search,
} from './recipes';

export const useFeed = () => useQuery({ queryKey: ['feed'], queryFn: getFeed });

export const useRecipe = (id: string) =>
  useQuery({ queryKey: ['recipe', id], queryFn: () => getRecipe(id) });

export const useRecipes = (ids: string[]) =>
  useQuery({ queryKey: ['recipes', ids], queryFn: () => getRecipes(ids) });

export const useCreator = (id: string) =>
  useQuery({ queryKey: ['creator', id], queryFn: () => getCreator(id) });

export const useCreatorRecipes = (creatorId: string) =>
  useQuery({
    queryKey: ['creator-recipes', creatorId],
    queryFn: () => getCreatorRecipes(creatorId),
  });

export const useSearch = (query: string) =>
  useQuery({ queryKey: ['search', query.trim()], queryFn: () => search(query) });

export const useCooks = (recipeId: string | null) =>
  useQuery({
    queryKey: ['cooks', recipeId],
    queryFn: () => getCooks(recipeId as string),
    enabled: recipeId !== null,
  });

export const useComments = (recipeId: string) =>
  useQuery({ queryKey: ['comments', recipeId], queryFn: () => getComments(recipeId) });

/** Writes refresh every cached read: sample data is small, and it keeps counts honest. */
function useWrite<T>(fn: (input: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries() });
}

export const useAddComment = () => useWrite(addComment);
export const useMarkCooked = () => useWrite(markCooked);
export const usePublish = () => useWrite(publishRecipe);
