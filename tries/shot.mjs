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
const all = ['sub', 'trial', 'soon', 'none-bio', 'long', 'in', 'had', 'subscriptions', 'manage', 'nothere'];
await go('phone-light', all, { ...phone });
await go('phone-dark', all, { ...phone, colorScheme: 'dark' });
await go('small', ['sub', 'long', 'in', 'subscriptions'], { ...phone, viewport: { width: 320, height: 568 } });
await go('wide', ['sub', 'in'], { viewport: { width: 1280, height: 800 } });
await go('paid', ['sub'], { ...phone }, (g) => g.locator('.grid button').nth(2).tap());
await go('free', ['sub'], { ...phone }, (g) => g.locator('.grid button').nth(1).tap());
await go('go', ['sub', 'manage'], { ...phone }, (g) => g.locator('.go').first().tap());
await go('small-paid', ['sub'], { ...phone, viewport: { width: 320, height: 568 } }, (g) => g.locator('.grid button').nth(2).tap());
await go('wide-paid', ['sub'], { viewport: { width: 1280, height: 800 } }, (g) => g.locator('.grid button').nth(2).click());
await b.close();
