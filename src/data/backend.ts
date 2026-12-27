import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { Gone } from './limit';

/**
 * The Supabase connection. The publishable key is meant to ship in apps: what anyone can read or
 * write is decided by the database's access rules (supabase/migrations), not by this key.
 * Tests and the web preview run on sample data (EXPO_PUBLIC_DATA=sample).
 * Which copy of Salt it talks to comes from the build (docs/settings.md): the store's from the real one, all others the test copy.
 */
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ljgnbqcrkiwjvvelshoc.supabase.co';
export const KEY =
  process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_217WNEUogr4uajlHGVqnpg_H0y-wVsG';
/** Where the server functions are, for the ones that answer bit by bit. */
export const FUNCTIONS = `${URL}/functions/v1`;

export const live = process.env.EXPO_PUBLIC_DATA !== 'sample' && process.env.NODE_ENV !== 'test';

let client: SupabaseClient | undefined;
export const db = () =>
  (client ??= createClient(URL, KEY, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }));

export async function myId(): Promise<string> {
  const { data } = await db().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Sign in first');
  return id;
}

/** Supabase answers { data, error }; screens want data or a thrown error. */
export function must<T>({
  data,
  error,
}: {
  data: T | null;
  error: { message: string; code?: string } | null;
}): T {
  // Asked for by an id that isn't one: there's no such thing.
  if (error?.code === '22P02') throw new Gone(error.message);
  if (error) throw new Error(error.message);
  return data as T;
}
