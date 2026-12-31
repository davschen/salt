// The key that signs unsubscribe links: UNSUBSCRIBE_SECRET if the owner set one, else the
// project's own secret key (never sent anywhere; only used to sign).
export const signingSecret = () =>
  Deno.env.get('UNSUBSCRIBE_SECRET') ??
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  '';

const text = new TextEncoder();
/** A sign-in code as the database keeps it: of no use without the key. */
export async function signCode(email: string, code: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    text.encode(signingSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signed = await crypto.subtle.sign('HMAC', key, text.encode(`code ${email} ${code}`));
  return [...new Uint8Array(signed)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
