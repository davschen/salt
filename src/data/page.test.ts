import { webcrypto } from 'node:crypto';

import {
  COUNT,
  creatorPage,
  frontPage,
  linkIn,
  month,
  notHere,
  type Page,
} from '../../supabase/functions/_shared/page';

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

describe('the front page', () => {
  it('starts with 40 fans at $5, after every fee', async () => {
    const { body } = await frontPage({ shots: ['https://image.mux.com/a'], credit: 'Video: X' });
    expect(month(40, 5)).toEqual({
      yours: '$160.80',
      all: '$200.00',
      fees: '−$19.20',
      salt: '−$20.00',
    });
    for (const said of [
      '$160.80',
      '40 fans at $5',
      '−$19.20',
      'Video: X',
      'mailto:hello@cookwithsalt.com',
    ])
      expect(body).toContain(said);
  });

  it('counts the same in the browser', () => {
    // As much of a page as the script touches.
    const texts: Record<string, { textContent: string }> = {};
    const button = (of: string, up?: string) => {
      const it = { dataset: { of, up }, disabled: false, click: () => {} };
      return {
        ...it,
        addEventListener: (_: string, f: () => void) => (buttons[key(of, up)].click = f),
      };
    };
    const key = (of: string, up?: string) => of + (up ?? '');
    const buttons: Record<string, ReturnType<typeof button>> = {};
    for (const of of ['fans', 'price'])
      for (const up of [undefined, '1']) buttons[key(of, up)] = button(of, up);
    const page = {
      getElementById: (id: string) => (texts[id] ??= { textContent: '' }),
      querySelectorAll: () => Object.values(buttons),
    };
    new Function('document', COUNT)(page);
    const shown = () =>
      Object.fromEntries(['yours', 'all', 'fees', 'salt'].map((id) => [id, texts[id].textContent]));
    const press = (name: string) => {
      for (let i = 0; i < 200; i++) buttons[name].click();
    };
    press('fans1');
    press('price1');
    expect(texts.at.textContent).toBe('1,000 fans at $100');
    expect(shown()).toEqual(month(1000, 100));
    expect([buttons.fans1.disabled, buttons.fans.disabled]).toEqual([true, false]);
    press('fans');
    press('price');
    expect(texts.at.textContent).toBe('10 fans at $1');
    expect(shown()).toEqual(month(10, 1));
    expect(buttons.price.disabled).toBe(true);
  });
});
