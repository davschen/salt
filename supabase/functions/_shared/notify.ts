// New-recipe emails: who gets one, what it says, and unsubscribe tokens. Plain TypeScript
// (Web Crypto only), so Jest tests it too.

import { button, escape, frame, line, link, small, title as heading } from './email.ts';

export { escape };

/** Salt's own address: what its emails come from, and where people can write. */
export const SALT_EMAIL = 'hello@cookwithsalt.com';
export const FROM = `Salt <${SALT_EMAIL}>`;

/** Resend takes at most 100 emails per batch call. */
export const BATCH = 100;

/** The fans to email: every active subscriber, minus those who turned this creator off. */
export function recipients(subscribers: string[], turnedOff: Iterable<string>): string[] {
  const off = new Set(turnedOff);
  return [...new Set(subscribers)].filter((id) => !off.has(id));
}

/** `list` in runs of `size`. */
export function batches<T>(list: T[], size = BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export type RecipeEmail = {
  title: string;
  creator: string;
  /** A cover image link, when the video has one yet. */
  cover?: string;
  open: string;
  unsubscribe: string;
};

/** The email: subject, HTML and plain text. Everything from people is escaped. */
export function recipeEmail(e: RecipeEmail) {
  const html = frame(`New from ${e.creator}`, [
    line(`New from ${e.creator}`),
    heading(e.title),
    ...(e.cover
      ? [
          `<a href="${escape(e.open)}"><img src="${escape(e.cover)}" alt="" width="100%" style="display:block;width:100%;height:auto;border:0;border-radius:16px;margin:0 0 20px"></a>`,
        ]
      : []),
    button('Open in Salt', e.open),
    small(
      `You get this because you subscribe to ${escape(e.creator)} on Salt. ${link(`Stop new-recipe emails from ${e.creator}`, e.unsubscribe)}`,
    ),
  ]);
  const text = `New from ${e.creator}: ${e.title}\n\nOpen in Salt: ${e.open}\n\nStop new-recipe emails from ${e.creator}: ${e.unsubscribe}\n`;
  return { subject: `${e.creator} posted: ${e.title}`, html, text };
}

const b64url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
}

/** An unsubscribe token: who and which creator, signed, so a link can't be changed or made up. */
export async function unsubscribeToken(secret: string, person: string, creator: string) {
  return `${person}.${creator}.${await sign(secret, `unsubscribe:${person}:${creator}`)}`;
}

/** The person and creator in a token, or null if it's been tampered with. */
export async function readUnsubscribeToken(secret: string, token: string) {
  const [person, creator, sig] = token.split('.');
  if (!person || !creator || !sig) return null;
  const expected = await sign(secret, `unsubscribe:${person}:${creator}`);
  // Same length and every character equal, compared without stopping early.
  let diff = expected.length ^ sig.length;
  for (let i = 0; i < expected.length; i++)
    diff |= expected.charCodeAt(i) ^ (sig.charCodeAt(i) || 0);
  return diff === 0 ? { person, creator } : null;
}
