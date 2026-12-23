import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('create: a step’s timer asks only for what its button says', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('4 steps ready')).toBeVisible();
  await page
    .getByLabel('Step 2, what to do')
    .fill('Stretch and fold once every 45 minutes, repeat 4 times');
  await page.getByLabel('Step 2, what to do').blur();
  await page.getByRole('button', { name: /^Step 2 timer/ }).click();
  await expect(page.getByRole('button', { name: 'Remove timer' })).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'timer-sheet', errors, { background: false });
});
