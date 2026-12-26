import { webcrypto } from 'node:crypto';

import { creatorPage, linkIn, notHere, type Page } from '../../supabase/functions/_shared/page';

if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });

const maria: Page = {
  ...{
    link: 'maria',
    name: 'Maria <b>& co',
    bio: 'Sunday "bakes"\n</script><script>x',
    photo: null,
  },
  recipes: [
    {
      ...{ id: '1', title: 'Cutlet', paid: true },
      ...{
        stream: 'https://stream.mux.com/a.m3u8?token=t&x=1',
        poster: 'https://image.mux.com/a/thumbnail.jpg?token=p#57.4',
      },
    },
    { id: '2', title: 'Bread', paid: false, stream: 'https://s/b', poster: 'https://p/b' },
  ],
};

it('shows who it is, their recipes, and a lock on the paid ones', async () => {
  const { status, body } = await creatorPage(maria);
  expect(status).toBe(200);
  expect(body).toContain('<h1>Maria &lt;b&gt;&amp; co</h1>');
  expect(body!.match(/<li>/g)).toHaveLength(2);
  expect(body!.match(/class="lock"/g)).toHaveLength(1);
  expect(body).toContain('Coming to iPhone soon');
});

it('gives a message its name and picture, without the part only phones use', async () => {
  const { body } = await creatorPage(maria);
  expect(body).toContain('property="og:title" content="Maria &lt;b&gt;&amp; co"');
  expect(body).toContain(
    'property="og:image" content="https://image.mux.com/a/thumbnail.jpg?token=p"',
  );
  expect((await creatorPage({ ...maria, photo: 'https://x/me.jpg' })).body).toContain(
    'content="https://x/me.jpg"',
  );
});

it('runs nothing a creator writes, sets no cookies and stays out of search', async () => {
  const { body, headers } = await creatorPage(maria);
  expect(body!.match(/<script>/g)).toHaveLength(1);
  expect(headers['content-security-policy']).toMatch(
    /script-src 'sha256-[^']+' https:\/\/cdn\.jsdelivr\.net\/npm\/hls/,
  );
  expect(headers['x-robots-tag']).toContain('noindex');
  expect(Object.keys(headers)).not.toContain('set-cookie');
});

it('says so when there is no such page', async () => {
  const { status, body } = await notHere();
  expect(status).toBe(404);
  expect(body).toContain('This page isn’t here');
});

it('finds the link in an address', () => {
  expect(['/maria', '/Maria/', '/zoe-2'].map(linkIn)).toEqual(['maria', 'maria', 'zoe-2']);
  expect(['/', '/a/b', '/a--b', '/%00', '/.env', `/${'a'.repeat(99)}`].map(linkIn)).toEqual(
    Array(6).fill(null),
  );
});
