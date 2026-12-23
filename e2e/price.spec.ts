import { test } from '@playwright/test';

import { check, open } from './visual';

test('price: a few to choose from, or your own', async ({ page }, info) => {
  const errors = await open(page, '/earnings');
  await page.getByRole('button', { name: /^Monthly price/ }).click();
  await page.waitForTimeout(600);
  await check(page, info, 'price', errors, { background: false });
  await page.getByRole('radio', { name: 'Custom' }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'price-custom', errors, { background: false });
});
