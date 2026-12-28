import { devices, webkit } from '@playwright/test';
import fs from 'node:fs';
const b = await webkit.launch(); fs.mkdirSync('out', { recursive: true });
const phone = devices['iPhone 15'];
const go = async (name, pages, o, act) => {
  const c = await b.newContext(o);
  for (const p of pages) {
    const g = await c.newPage(); const errs = []; g.on('pageerror', (e) => errs.push(e.message)); g.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await g.goto(`http://localhost:4555/${p}`); await g.waitForTimeout(500);
    if (act) { await act(g); await g.waitForTimeout(700); }
    const over = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(name, p, over > 0 ? `WIDER ${over}` : 'fits', errs.join(' | ').slice(0, 300));
    await g.screenshot({ path: `out/${name}-${p}.png` }); await g.close();
  }
  await c.close();
};
const small = { width: 320, height: 568 };
await go('light', ['sub', 'none-bio', 'one', 'worst', 'twenty', 'in', 'subscriptions'], { ...phone });
await go('dark', ['sub', 'none-bio', 'worst-none'], { ...phone, colorScheme: 'dark' });
await go('small', ['sub', 'none-bio', 'worst'], { ...phone, viewport: small });
await go('wide', ['sub', 'none-bio'], { viewport: { width: 1280, height: 800 } });
await go('swiped', ['sub', 'twenty'], { ...phone }, async (g) => { await g.evaluate(() => document.querySelector('.deck').scrollTo({ left: 330 })); await g.waitForTimeout(600); console.log('left', await g.evaluate(() => { const d = document.querySelector('.deck'); return [d.scrollLeft, d.children[1].getBoundingClientRect().left]; })); });
await go('last', ['twenty'], { ...phone }, (g) => g.evaluate(() => document.querySelector('.deck').scrollTo({ left: 99999 })));
await go('opened', ['sub'], { ...phone }, (g) => g.locator('.card').nth(0).tap());
await go('paid', ['sub'], { ...phone }, (g) => g.locator('.grid button').nth(2).tap());
await go('still', ['none-bio'], { ...phone, reducedMotion: 'reduce' }, async (g) => { const p = () => g.evaluate(() => document.querySelector('canvas').toDataURL().length + document.querySelector('canvas').toDataURL().slice(-400)); const a = await p(); await g.waitForTimeout(500); console.log('stands still:', a === (await p())); });
await go('moves', ['none-bio'], { ...phone }, async (g) => { const p = () => g.evaluate(() => document.querySelector('canvas').toDataURL()); const a = await p(); await g.waitForTimeout(500); console.log('moves:', a !== (await p())); });
await b.close();
