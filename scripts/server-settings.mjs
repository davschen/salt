// Part of the deploy: who sends the sign-in emails (supabase/smtp.json; the CLI can't do that without its key), and then
// whether the server really says what supabase/config.toml says. Prints no key. Needs PROJECT_REF, SUPABASE_ACCESS_TOKEN.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { PROJECT_REF, SUPABASE_ACCESS_TOKEN, RESEND_SMTP_KEY } = process.env;
const api = `https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth`;
const headers = {
  Authorization: `Bearer ${SUPABASE_ACCESS_TOKEN}`,
  'Content-Type': 'application/json',
};
const ask = async (init) => {
  const res = await fetch(api, { headers, ...init });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
  return res.json();
};

const want = JSON.parse(readFileSync(new URL('../supabase/smtp.json', import.meta.url), 'utf8'));
const now = await ask();
const other = Object.keys(want).filter((k) => String(now[k]) !== String(want[k]));
if (!now.smtp_pass && !RESEND_SMTP_KEY) {
  // Without its key, naming the sender would stop the emails there are.
  console.log(
    'Sign-in emails: no key yet (GitHub secret RESEND_SMTP_KEY). Supabase sends them, a few an hour.',
  );
} else if (other.length || (RESEND_SMTP_KEY && !now.smtp_pass)) {
  const patch = { ...want, ...(RESEND_SMTP_KEY && { smtp_pass: RESEND_SMTP_KEY }) };
  const after = await ask({ method: 'PATCH', body: JSON.stringify(patch) });
  if (!after.smtp_pass) throw new Error('The sender lost its key');
  console.log(`Sign-in emails: ${other.join(', ') || 'the key'} set`);
}

const said = execFileSync(
  'supabase',
  ['config', 'diff', `--remote=${PROJECT_REF}`, '--output-format', 'json'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
);
const { changes } = JSON.parse(said.slice(said.indexOf('{')));
const wrong = changes
  .map((c) => ({ ...c, name: c.path.join('.') }))
  // Set above.
  .filter((c) => !c.name.startsWith('auth.email.smtp.'));
for (const { name, class: kind } of wrong)
  console.log(`Different on the server: ${name} (${kind})`);
if (wrong.length) {
  console.log(
    'A setting changed in the dashboard? Bring it into supabase/config.toml (docs/settings.md).',
  );
  process.exit(1);
}
console.log('The server says what the repo says.');
