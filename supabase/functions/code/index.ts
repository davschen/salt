// The way in: a code by email.
// POST { email } sends one, and ends the one before → { digits }, how long it is. 429 within a minute of the last.
// POST { email, code } → { token } for the app to sign in with (`verifyOtp`), or 403. Also for a new address: that makes the account.
//
// Ours and not Supabase's own, because that counts wrong guesses for each connection only: six digits need them counted for each
// address (supabase/migrations/…_codes.sql). Whoever asks Supabase itself gets a code of ten digits, and so does everybody while our
// own emails don't go: Supabase has a key of its own for them.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

import { admin } from '../_shared/admin.ts';
import { codeEmail, CODE_SUBJECT } from '../_shared/email.ts';
import { FROM } from '../_shared/notify.ts';
import { signCode } from '../_shared/secret.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const say = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

/** Asked in an hour: from one connection, and by everybody. */
const EACH = 60;
const ALL = 300;
/** Guesses in an hour from one connection. */
const GUESSES = 200;
/** Supabase's own (`otp_length` in config.toml). */
const LONG = 10;
const PUBLIC =
  JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_ANON_KEY');

/** So many digits, each as likely as the next. */
const digits = (many: number) => {
  let code = '';
  while (code.length < many)
    for (const n of crypto.getRandomValues(new Uint8Array(16)))
      if (n < 250 && code.length < many) code += n % 10;
  return code;
};
async function db<T>(name: string, given: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(name, given);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

async function sent(email: string, from: string): Promise<Response> {
  const many = await db<number | null>('code_length', { address: email });
  if (!many) return say({ error: 'You can get a new code in a minute' }, 429);
  const limits = [
    [`address ${from}`, EACH],
    ['everybody', ALL],
  ] as const;
  for (const [who, most] of limits)
    if (!(await db<boolean>('web_try', { who, what: 'code', most })))
      return say({ error: 'That’s a lot of codes. Try again in an hour' }, 429);
  const code = digits(many);
  const signed = await signCode(email, code);
  await db('code_sent', { address: email, signed });
  const key = Deno.env.get('RESEND_API_KEY');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...{ from: FROM, to: email, subject: CODE_SUBJECT(code), html: codeEmail(code) },
      text: `Your verification code:\n\n${code}\n\nEnter it in the app. It expires in 15 minutes.\nIf you didn’t ask for it, ignore this email.\n`,
    }),
  });
  if (res.ok) return say({ digits: many });
  // Never the address or the code.
  console.error('code', `Resend answered ${res.status}${key ? '' : ', RESEND_API_KEY is missing'}`);
  await db('code_unsent', { address: email, signed });
  const { error } = await admin.auth.signInWithOtp({ email });
  if (!error) return say({ digits: LONG });
  console.error('code', `Supabase: ${error.code}`);
  return say({ error: 'We couldn’t send a code' }, error.status === 429 ? 429 : 502);
}

/** Whether it's one Supabase sent. From here it's one connection, so its own count of guesses stands. */
async function theirs(email: string, code: string) {
  if (code.length !== LONG) return false;
  const app = createClient(Deno.env.get('SUPABASE_URL')!, PUBLIC, {
    auth: { persistSession: false },
  });
  const { data } = await app.auth.verifyOtp({ email, token: code, type: 'email' });
  if (data.session) await app.auth.signOut({ scope: 'local' });
  return Boolean(data.session);
}

async function checked(email: string, code: string, from: string): Promise<Response> {
  const no = () => say({ error: 'That code is wrong or too old' }, 403);
  if (!(await db<boolean>('web_try', { who: `address ${from}`, what: 'guess', most: GUESSES })))
    return say({ error: 'That’s a lot of tries. Try again in an hour' }, 429);
  if (!/^\d{6,10}$/.test(code)) return no();
  const right = await db<boolean>('code_right', {
    address: email,
    signed: await signCode(email, code),
  });
  if (!right && !(await theirs(email, code))) return no();
  // Makes the account too, for who has none.
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (error) throw error;
  return say({ token: data.properties.hashed_token });
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') return say({});
    if (req.method !== 'POST') return say({ error: 'Use POST' }, 405);
    const given = await req.json().catch(() => null);
    const email = typeof given?.email === 'string' ? given.email.trim().toLowerCase() : '';
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254)
      return say({ error: 'Which email?' }, 400);
    const from = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
    try {
      return given.code === undefined
        ? await sent(email, from)
        : await checked(email, String(given.code).trim(), from);
    } catch (e) {
      console.error('code', String((e as Error).message).slice(0, 200));
      return say({ error: 'Something went wrong. Try again' }, 500);
    }
  },
};
