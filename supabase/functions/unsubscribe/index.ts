// The unsubscribe link in new-recipe emails: GET ?t=<signed token>. Turns off that creator's
// new-recipe emails for that person and says so. No sign-in needed: the token is signed.
// Supabase serves function pages as plain text on its own domain, so this answers in text.
import { admin } from '../_shared/admin.ts';
import { readUnsubscribeToken } from '../_shared/notify.ts';
import { signingSecret } from '../_shared/secret.ts';

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export default {
  async fetch(req: Request) {
    const token = new URL(req.url).searchParams.get('t') ?? '';
    const who = await readUnsubscribeToken(signingSecret(), token);
    if (!who)
      return text(
        'This link has expired or was changed. You can turn emails off in salt: Profile, Emails.',
        400,
      );

    const { error } = await admin
      .from('email_prefs')
      .upsert(
        { person_id: who.person, creator_id: who.creator, new_recipes: false },
        { onConflict: 'person_id,creator_id' },
      );
    if (error)
      return text(
        'Something went wrong. Please try again, or turn emails off in salt: Profile, Emails.',
        500,
      );

    const { data } = await admin
      .from('profiles')
      .select('name')
      .eq('id', who.creator)
      .maybeSingle();
    return text(
      `You won't get new-recipe emails from ${data?.name || 'this creator'}.\n\nYou can turn them back on in salt: Profile, Emails.`,
    );
  },
};
