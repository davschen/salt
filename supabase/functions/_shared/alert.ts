// Something the owner has to hear about: one row for each thing (`what`), however often it's tried again.
import { admin } from './admin.ts';

/** Never throws, so that it can't make things worse. No names, addresses or keys. */
export async function alert(what: string, words: string) {
  console.error('alert:', what, words);
  const { error } = await admin.rpc('raise_alert', { what, words });
  if (error) console.error('alert not kept:', error.message);
}
