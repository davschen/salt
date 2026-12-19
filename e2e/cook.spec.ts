import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('cook: a step and the finish view', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-gnocchi');
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await check(page, info, 'cook-step', errors, { background: false });

  for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Step 5 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByText('Nice.')).toBeVisible();
  await check(page, info, 'cook-finish', errors, { background: false });
});
