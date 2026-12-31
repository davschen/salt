// A database client with the project's secret key, for server functions only.
// New-style secret keys (sb_secret_...) must travel in the apikey header alone: sent as a Bearer
// token too, the platform tries to read them as a user's token and refuses the request.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const secret =
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ??
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  '';

export const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (secret.startsWith('sb_')) headers.delete('Authorization');
      return fetch(input, { ...init, headers });
    },
  },
});
