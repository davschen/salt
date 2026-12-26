// Something the owner has to hear about: one row for each thing (`what`), however often it's tried again. A new row
// calls the function `money`, which sends it on.
import { admin } from './admin.ts';
import { copyOf } from './copy.ts';
import { FROM, SALT_EMAIL } from './notify.ts';

/** Never throws, so that it can't make things worse. No names, addresses or keys. */
export async function alert(what: string, words: string) {
  console.error('alert:', what, words);
  const { error } = await admin.rpc('raise_alert', { what, words });
  if (error) console.error('alert not kept:', error.message);
}

/**
 * Emails what nobody has been told yet, one email for each thing. Only on the real copy: on the test copy they stay in
 * `private.alerts`, or every rehearsal would write to the owner. One that starts with "hello" always goes, to try it.
 */
export async function tell() {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return 0;
  const copy = copyOf(Deno.env.get('SALT_COPY'));
  const { data } = await admin.rpc('untold');
  const failed: string[] = [];
  let sent = 0;
  for (const { what, words } of (data ?? []) as { what: string; words: string }[]) {
    if (copy !== 'real' && !what.startsWith('hello')) continue;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...{ from: FROM, to: [SALT_EMAIL] },
        subject: `${copy === 'real' ? '' : '[Test copy] '}Payments: ${words.split(/[.:] /)[0].slice(0, 90)}`,
        text: `${words}\n\n(${what})\n`,
      }),
    }).catch(() => null);
    if (res?.ok) sent++;
    else failed.push(what);
  }
  if (failed.length) await admin.rpc('not_told', { whats: failed });
  return sent;
}
