import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { COOK, WRITE, COUNT, frontPage, month } from '../../supabase/functions/_shared/front';
import {
  HLS_HASH,
  appLinks,
  creatorPage,
  joinedPage,
  linkIn,
  nameSize,
  notHere,
  onlyNow,
  type Page,
} from '../../supabase/functions/_shared/page';
import { frontCheck } from '../../supabase/functions/_shared/front-check';
import { CLIPS, FILES, HLS, ICON } from '../../supabase/functions/_shared/site';
import { STILLS } from '../../supabase/functions/_shared/stills';
import { OPEN, textPage, toHtml } from '../../supabase/functions/_shared/text-page';
import { WORDS } from '../../supabase/functions/_shared/words';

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

it('shows who it is, their recipes, and whether each is free or paid', async () => {
  const { status, body } = await creatorPage(maria);
  expect(status).toBe(200);
  expect(body).toContain('<h1>Maria &lt;b&gt;&amp; co</h1>');
  expect(body!.match(/class="card"/g)).toHaveLength(2);
  expect(body!.match(/class="tag"[^>]*><svg.*?<\/svg>Paid</g)).toHaveLength(1);
  expect(body!.match(/class="tag free"[^>]*><svg.*?<\/svg>Free</g)).toHaveLength(1);
  expect(body).toContain('aria-label="Cutlet, paid"');
  expect(body).toContain('Coming to iPhone soon');
});

it('offers the app only once there is an App Store page', async () => {
  const without = (await creatorPage(maria)).body!;
  expect(without).not.toMatch(/apple-itunes-app|class="bar"|Cook along|data-app/);
  const { body } = await creatorPage({ ...maria, app: '1234567890' });
  expect(body).toContain(
    '<meta name="apple-itunes-app" content="app-id=1234567890, app-argument=https://cookwithsalt.com/maria">',
  );
  // Ours is there but not shown: only an iPhone's other browsers show it, by the script.
  expect(body).toContain('<div class="bar" hidden>');
  expect(body).toContain('>Cook along in Salt</button>');
  expect(body).not.toContain('Coming to iPhone soon');
  const script = /<script>([\s\S]*)<\/script>/.exec(body!)![1];
  expect(() => new Function(script)).not.toThrow();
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

it('is still a page before the first recipe', async () => {
  const { status, body } = await creatorPage({ ...maria, recipes: [] });
  expect(status).toBe(200);
  expect(body).toContain('The first recipes are on their way');
  // Salt falls, and there's no video to open. With recipes it's the other way round.
  expect(body).toContain('function salt(');
  expect(body).not.toMatch(/<dialog|class="grid"/);
  expect((await creatorPage(maria)).body).not.toContain('function salt(');
});

it('a look at your own is kept nowhere and tells a message nothing', async () => {
  const { body, headers } = onlyNow(await creatorPage(maria, false));
  expect(headers['cache-control']).toBe('private, no-store');
  expect(headers['x-robots-tag']).toContain('noindex');
  expect(body).not.toMatch(/og:|twitter:/);
  expect(body!.match(/class="card"/g)).toHaveLength(2);
});

const JOIN = 'https://db.co/functions/v1/join';
it('sells only when it can, and says what it costs as the app does', async () => {
  const offer = { cents: 700, trial: 0, who: { link: 'maria' } };
  const sells = await creatorPage({ ...maria, offer }, true, JOIN);
  expect(sells.body).toContain('Subscribe for $7 a month');
  expect(sells.body).toContain('Renews every month. Cancel anytime.');
  // Few enough to swipe through; from the fourth on they're all there at a glance too.
  expect(sells.body).not.toContain('class="grid"');
  const four = [...maria.recipes, ...maria.recipes];
  const many = await creatorPage({ ...maria, offer, recipes: four }, true, JOIN);
  expect(many.body).toContain('2 of 4 are free');
  expect(many.body!.match(/<li>/g)).toHaveLength(4);
  expect(sells.headers['content-security-policy']).toContain(JOIN);
  const trial = await creatorPage({ ...maria, offer: { ...offer, trial: 7 } }, true, JOIN);
  expect(trial.body).toContain('Start free trial');
  expect(trial.body).toContain('Free for 7 days, then $7\u00a0a\u00a0month. Cancel anytime.');
  const not = await creatorPage(maria, true, JOIN);
  expect(not.body).not.toMatch(/class="go"|data-join/);
  expect(not.headers['content-security-policy']).not.toContain(JOIN);
});

it('after paying, says what became of it and only half the address', async () => {
  const joined = {
    ...{ email: 'dav<id96@gmail.com', creator: 'Maria <b>', link: 'maria' },
    ...{ cents: 700, free: false },
  };
  const { body } = await joinedPage({ ...joined, verdict: 'in' });
  expect(body).toContain('You’re in');
  expect(body).toContain('<b>d•••6@gmail.com</b>');
  expect(body).toContain('Maria &lt;b&gt;’s recipes');
  expect(body).not.toContain('id96');
  const trial = await joinedPage({ ...joined, free: true, verdict: 'trial' });
  expect(trial.body).toContain('href="/maria#now"');
  for (const verdict of ['already', 'self', 'gone'] as const)
    expect((await joinedPage({ ...joined, verdict })).body).toContain('goes back to your card');
});

it('runs nothing a creator writes, sets no cookies and stays out of search', async () => {
  const { body, headers } = await creatorPage(maria);
  expect(body!.match(/<script>/g)).toHaveLength(1);
  expect(headers['content-security-policy']).toMatch(
    /script-src 'sha256-[^']+' https:\/\/\w+\.supabase\.co\/storage\/v1\/object\/public\/site\/hls/,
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

it('opens the app from a creator’s link, not from a page only the web has', () => {
  const { appIDs, components } = appLinks('TEAM').applinks.details[0];
  expect(appIDs).toEqual(['TEAM.com.cookwithsalt.app']);
  expect(components.filter((c) => 'exclude' in c).map((c) => c['/'])).toEqual(
    expect.arrayContaining(['/', '/privacy', '/terms', '/help']),
  );
  expect(components.at(-1)).toEqual({ '/': '/?*' });
});

const recipe = {
  ...{
    credit: 'Video: X',
    sound: true,
  },
  steps: [
    ['Mix <it>.', 4],
    ['Rest it.', 30],
    ['Press it.', 34],
    ['Fry it.', 48],
  ].map(([text, start], i, all) => ({
    ...{ text: String(text), start: Number(start), end: Number(all[i + 1]?.[1] ?? 60) },
    ...{ picture: `https://i/s${i}`, strip: [`https://i/p${i}`] },
    ...{ clip: `https://i/${i}.mp4`, still: `https://i/${i}.jpg` },
    ingredients: i ? [] : [{ name: 'white pepper', qty: 1.5, unit: 'tsp' }],
  })),
};

describe('the front page', () => {
  it('shows a recipe as cook mode and as what salt wrote down', async () => {
    const { body, headers } = await frontPage(recipe);
    for (const said of ['Step 4 of 4', 'Mix &lt;it&gt;.', '1½ tsp white pepper', '0:00 / 0:12'])
      expect(body).toContain(said);
    expect(body).toContain('Turn sound on');
    expect((await frontPage({ ...recipe, sound: false })).body).not.toContain(
      'class="glass sound"',
    );
    // Its scripts are one, so the header lets it run.
    expect(body!.match(/<script>/g)).toHaveLength(1);
    expect(headers['content-security-policy']).toContain("'sha256-");
    for (const script of [COOK, WRITE]) expect(() => new Function(script)).not.toThrow();
  });

  it('goes without what needs a recipe when there’s none', async () => {
    const { body } = await frontPage(null);
    expect(body).not.toContain('class="cook"');
    expect(body).toContain('$1,437.50');
  });

  it('starts with 250 paying fans at $7, after every fee', async () => {
    const { body } = await frontPage(recipe);
    expect(month(250, 7)).toEqual({
      yours: '$1,437.50',
      all: '$1,750.00',
      fees: '−$137.50',
      salt: '−$175.00',
    });
    for (const said of [
      '$1,437.50',
      '250 paying fans at $7',
      '−$137.50',
      'Just an example.',
      'Video: X',
      'mailto:hello@cookwithsalt.com',
      'property="og:image" content="https://cookwithsalt.com/_/card-2.jpg"',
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
    expect(texts.at.textContent).toBe('10,000 paying fans at $100');
    expect(shown()).toEqual(month(10000, 100));
    expect([buttons.fans1.disabled, buttons.fans.disabled]).toEqual([true, false]);
    press('fans');
    press('price');
    expect(texts.at.textContent).toBe('10 paying fans at $1');
    expect(shown()).toEqual(month(10, 1));
    expect(buttons.price.disabled).toBe(true);
    // 10 at a time up to 100, 50 up to 1,000, then 500, and the same way back.
    const walk = (name: string, times: number) =>
      Array.from({ length: times }, () => (buttons[name].click(), texts.fans.textContent));
    expect(walk('fans1', 30).filter((_, i) => [7, 8, 9, 26, 27, 28].includes(i))).toEqual([
      ...['90', '100', '150', '1,000', '1,500', '2,000'],
    ]);
    expect(walk('fans', 23).filter((_, i) => [1, 2, 3, 20, 21, 22].includes(i))).toEqual([
      ...['1,500', '1,000', '950', '100', '90', '80'],
    ]);
  });
});

describe('a creator’s name', () => {
  it('makes a long word smaller instead of breaking it', async () => {
    expect(nameSize('Maria Costa')).toBe('');
    expect(nameSize('Bartholomew Featherstonehaugh')).toContain('/8.84)');
    expect(nameSize('Jean-Baptiste')).toBe('');
  });
});

describe('privacy, terms and help', () => {
  const text = '# Terms\n\nJan 1\n\n## Who\n\nBy **salt** & you <b>.\n\n- **Age.** 13\n- Two';

  it('stay closed until they’re opened, and with a bracket or as a draft whatever happens', async () => {
    const status = async (t: string, open: string[]) => (await textPage('terms', t, open)).status;
    expect(await status(text, [])).toBe(404);
    expect(await status(text, ['terms'])).toBe(200);
    for (const left of ['\\n\\[NAME\\]', ' [MAILING ADDRESS]'])
      expect(await status(text + left, ['terms'])).toBe(404);
    expect(await status(text.replace('Terms', 'Terms (draft)'), ['terms'])).toBe(404);
    for (const name of OPEN) expect((await textPage(name, WORDS[name])).status).toBe(200);
  });

  it('read as they were written, and nothing in them runs', async () => {
    expect(toHtml(text)).toBe(
      '<h1>Terms</h1><p>Jan 1</p><h2>Who</h2><p>By <strong>salt</strong> &amp; you &lt;b&gt;.</p><ul><li><strong>Age.</strong> 13</li><li>Two</li></ul>',
    );
    expect(toHtml('| A | B |\n| --- | --- |\n| Mux | Video |')).toBe(
      '<dl><div><dt>Mux</dt><dd>Video</dd></div></dl>',
    );
    expect(toHtml('**Why?**\nWrite to hello@cookwithsalt.com.')).toBe(
      '<p><strong>Why?</strong>Write to <a href="mailto:hello@cookwithsalt.com">hello@cookwithsalt.com</a>.</p>',
    );
    // Nothing of the real ones is left as Markdown.
    for (const real of Object.values(WORDS)) expect(toHtml(real)).not.toMatch(/\*\*|\| |^#/m);
  });
});

it('keeps the styles of creators’ pages off the front page, whose cards are its own', async () => {
  // On 27 December their `.card` came in and squashed cook mode's video to nothing.
  const { body } = await frontPage(recipe);
  expect(body!.match(/^\.card\{/gm)).toHaveLength(1);
  expect(body).not.toContain('.deck{');
  expect((await creatorPage(maria)).body).toContain('.deck{');
});

describe('the website’s own files', () => {
  const start = (file: Buffer) => createHash('sha256').update(file).digest('hex').slice(0, 8);

  it('are in the repo, each with the start of its hash in its name', () => {
    for (const url of [...CLIPS, HLS, ICON]) {
      const name = url.slice(FILES.length);
      expect(name).toContain(`.${start(readFileSync(`web/site/${name}`))}.`);
    }
    const player = readFileSync(`web/site/${HLS.slice(FILES.length)}`);
    expect(HLS_HASH).toBe(`sha384-${createHash('sha384').update(player).digest('base64')}`);
    expect(STILLS).toHaveLength(CLIPS.length);
    for (const { path, base64 } of STILLS)
      expect(path).toContain(`.${start(Buffer.from(base64, 'base64'))}.`);
  });

  it('are looked at every night: what doesn’t come, or not in parts, is said without its token', async () => {
    const html = `<style>src:url(/_/a.woff2)</style><img src="https://image.mux.com/p.jpg?token=secret"><video src="${CLIPS[0]}"></video><video src="${CLIPS[1]}"></video>`;
    const answers: Record<string, number> = { [CLIPS[0]]: 206, [CLIPS[1]]: 200, 'p.jpg': 403 };
    const get = jest.fn(async (url: string) => {
      const status = Object.entries(answers).find(([u]) => url.includes(u))?.[1] ?? 200;
      return { ok: status < 300, status, text: async () => html, body: null };
    });
    expect(await frontCheck(get as unknown as typeof fetch)).toEqual([
      'https://image.mux.com/p.jpg (403)',
      `${CLIPS[1]} (200)`,
    ]);
    expect(get).toHaveBeenCalledWith('https://cookwithsalt.com/_/a.woff2', undefined);
  });
});
