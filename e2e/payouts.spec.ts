import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('payouts: what you need first', async ({ page }, info) => {
  const errors = await open(page, '/earnings');
  await page.getByRole('button', { name: 'Set up payouts' }).click();
  await page.waitForTimeout(600);
  await check(page, info, 'payouts', errors, { background: false });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Payouts are set up', { exact: true })).toBeVisible();
});
