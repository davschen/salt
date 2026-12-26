// The way in for Apple's reviewer, who can't read our email: one account, one code that stays the same.
// POST { email, code } → { token } for the app to sign in with, or 404. The app asks here after a code wasn't right.
//
// Shut unless REVIEW_EMAIL, REVIEW_CODE and REVIEW_UNTIL (YYYY-MM-DD, at most 60 days ahead) are all set in Supabase, so it
// closes by itself. It opens that one account and never the owner's, and takes 20 tries a day from everybody together:
// guessing takes the address, which isn't written down anywhere here, and then years.
import { admin } from '../_shared/admin.ts';
import { reviewer } from '../_shared/reviewer.ts';

const no = () => Response.json({ error: 'Not here' }, { status: 404 });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return no();
  const given = await req.json().catch(() => null);
  const set = {
    email: Deno.env.get('REVIEW_EMAIL'),
    code: Deno.env.get('REVIEW_CODE'),
    until: Deno.env.get('REVIEW_UNTIL'),
  };
  const answer = reviewer(set, given, new Date());
  // Only guesses at the right account count: anybody's wrong code comes by here.
  if (answer === 'shut' || answer === 'other') return no();
  const { data: may, error } = await admin.rpc('review_try');
  if (error) console.error('review', error.message);
  if (error || !may || answer !== 'right') return no();

  const { data: made, error: failed } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: set.email!,
  });
  if (failed || !made.user) {
    console.error('review', failed?.message);
    return no();
  }
  const { data: runs } = await admin.rpc('runs_salt', { person: made.user.id });
  if (runs !== false) return no();
  return Response.json({ token: made.properties.hashed_token });
});
