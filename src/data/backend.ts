// Try only: a pretend server on this Mac, behind a connection that can be made bad (tries/line.mjs).
/* eslint-disable */
export const KEY = 'k';
export const FUNCTIONS = 'http://127.0.0.1:9101/functions/v1';
export const FUNCTIONS_TOO = 'http://localhost:9102/functions/v1';
export const live = false;
const session = { access_token: 't', user: { id: 'u' } };
export const db = (): any => ({
  auth: { getSession: async () => ({ data: { session } }) },
  functions: {
    invoke: async (name: string, { body }: any) => {
      try {
        const r = await fetch(`${FUNCTIONS}/${name}`, { method: 'POST', body: JSON.stringify(body) });
        return { data: await r.json(), error: null };
      } catch (error) {
        return { data: null, error };
      }
    },
  },
});
export const myId = async () => 'u';
export function must<T>({ data }: { data: T | null; error: any }): T {
  return data as T;
}
<<<<<<< HEAD
export async function reachable() {
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), 9000);
  try {
    await Promise.any(['http://127.0.0.1:9101', 'http://localhost:9102'].map((x) => fetch(`${x}/health?${Date.now()}`, { signal: stop.signal })));
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(late);
    stop.abort();
  }
}
