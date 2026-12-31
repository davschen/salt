import { readFileSync } from 'node:fs';

import { codeEmail, CODE_SUBJECT } from './email';
import { joinedEmail, manageEmail } from './join-words';
import { recipeEmail } from './notify';
import { renewalEmail } from './renewals';

const code = readFileSync('supabase/templates/code.html', 'utf8');

// Changed `frame` or `codeEmail`? Write what this says it expected into the file.
it('Supabase sends the code in the same frame as everything else', () => {
  expect(code).toBe(codeEmail('{{ .Token }}'));
});

it('Gmail can find the code: said right before it, and alone', () => {
  const words = code
    .replace(/<head>.*<\/head>/s, '')
    .replace(/<[^>]+>/g, '\n')
    .replace('{{ .Token }}', '27481936');
  expect(words).toMatch(/verification code:\s+27481936\n/);
  expect(words.match(/\d+/g)).toEqual(['27481936', '15']);
  expect(CODE_SUBJECT('274819')).toBe('Salt verification code: 274819');
  const subjects = readFileSync('supabase/config.toml', 'utf8').match(/^subject = .*$/gm);
  expect(subjects).toEqual(Array(2).fill('subject = "Salt verification code: {{ .Token }}"'));
});

it('every email has the head, and nothing of what people write runs', () => {
  const bad = '<script>x</script>';
  const url = 'https://x.co/?a=1&b="';
  const mails = [
    recipeEmail({ title: bad, creator: bad, cover: url, open: url, unsubscribe: url }),
    renewalEmail({ creator: bad, cents: 700, renews: null, cancel: url, contact: bad }),
    joinedEmail({ verdict: 'in', email: bad, creator: bad, link: 'x', cents: 700, free: false }),
    manageEmail(url),
  ];
  for (const { html, text } of mails) {
    expect(html).toContain('https://cookwithsalt.com/_/mail-1.png');
    expect(html).not.toMatch(/<script|a=1&b="|#231f1c|#fbf6ee|#8c8279/);
    expect(text).not.toBe('');
  }
});
