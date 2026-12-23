import { db, live } from './backend';

/**
 * What salt's owner changes in Salt's recipes, for the server to learn from. The database keeps
 * nothing of anyone else's.
 */
export async function keepEdits(key: string, what: object, recipeId?: string) {
  if (!live) return;
  const { error } = await db().rpc('keep_edits', { key, what, recipe: recipeId ?? null });
  if (error) throw error;
}

/** Its draft is deleted. Never throws. */
export async function forgetEdits(key: string) {
  if (!live) return;
  await db()
    .rpc('forget_edits', { key })
    .then(undefined, () => undefined);
}
