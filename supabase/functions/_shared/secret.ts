// The key that signs unsubscribe links: UNSUBSCRIBE_SECRET if the owner set one, else the
// project's own secret key (never sent anywhere; only used to sign).
export const signingSecret = () =>
  Deno.env.get('UNSUBSCRIBE_SECRET') ??
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  '';
