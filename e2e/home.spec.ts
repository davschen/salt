import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('home: top, cooked-it sheet, and end of feed', async ({ page }, info) => {
  const errors = await open(page, '/');
  await expect(page.getByText('Salt picks').first()).toBeVisible();
  await check(page, info, 'home-top', errors);

  await page.getByRole('button', { name: 'Who cooked it' }).nth(1).click();
  await expect(page.getByText('Photos first.', { exact: false })).toBeVisible();
  await check(page, info, 'home-cooked-sheet', errors, { background: false });
});
