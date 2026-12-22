import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('cook: a step and the finish view', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-gnocchi');
  await expect(page.getByRole('button', { name: 'Go to step 1' })).toBeVisible();
  await check(page, info, 'cook-overview', errors, { background: false });
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await check(page, info, 'cook-step', errors, { background: false });

  for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Step 5 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Overview' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'cook-overview-started', errors, { background: false });
  await page.getByRole('button', { name: 'Back to step 5' }).click();
  await page.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByText('Nice.')).toBeVisible();
  await check(page, info, 'cook-finish', errors, { background: false });
});

test('cook: a recipe with waits says how long it takes', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-focaccia');
  await expect(page.getByText('6 steps · 6 h 55 min')).toBeVisible();
  await check(page, info, 'cook-timed-overview', errors, { background: false });
});
