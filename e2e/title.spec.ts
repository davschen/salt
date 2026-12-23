import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('create: the title turns into the header with the scroll', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByText('Salt has watched your video')).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('4 steps ready')).toBeVisible();
  await page.waitForTimeout(700);
  const title = page.getByLabel('Title');
  const box = (await title.boundingBox())!;
  await page.mouse.move(200, 400);
  // The header is 64 tall on the web.
  const gone = box.y + box.height - 8 - 64;
  for (const [name, y] of [
    ['before', gone - 50],
    ['half', gone - 18],
    ['after', gone + 6],
  ] as const) {
    await page.evaluate((top) => {
      const list = [...document.querySelectorAll('div')].find(
        (d) => d.scrollHeight > d.clientHeight + 200 && getComputedStyle(d).overflowY !== 'hidden',
      )!;
      list.scrollTop = top;
    }, y);
    await page.waitForTimeout(300);
    await check(page, info, `title-${name}`, errors, { background: false });
  }
});
