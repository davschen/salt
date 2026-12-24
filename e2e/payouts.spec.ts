import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('payouts: what you need first', async ({ page }, info) => {
  const errors = await open(page, '/earnings');
  await page.getByRole('button', { name: 'Set up payouts' }).click();
  await page.waitForTimeout(600);
  await check(page, info, 'payouts', errors, { background: false });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Payouts are set up', { exact: true })).toBeVisible();
  const row = page.getByRole('button', { name: 'Payouts and bank account' });
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await check(page, info, 'payouts-ready', errors, { background: false });
  await row.click();
  await expect(page.getByText('Couldn’t reach Stripe.')).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'payouts-page', errors, { background: false });
});
