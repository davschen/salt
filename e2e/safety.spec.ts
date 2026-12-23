import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('safety: reporting a recipe', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-gnocchi');
  await page.getByRole('button', { name: 'Recipe options' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'safety-menu', errors, { background: false });
  await page.getByText('Report this recipe').click();
  await page.getByRole('radio', { name: 'It’s spam, or not a recipe' }).click();
  await page.waitForTimeout(600);
  await check(page, info, 'safety-report', errors, { background: false });
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Thanks. We’ll take a look.')).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'safety-sent', errors, { background: false });
});

test('safety: someone’s page, and who you’ve blocked', async ({ page }, info) => {
  const errors = await open(page, '/creator/c-theo');
  await expect(page.getByRole('button', { name: 'Options for Theo cooks' })).toBeVisible();
  await check(page, info, 'safety-person', errors);
  await page.goto('/blocked');
  await expect(page.getByText('You haven’t blocked anyone.')).toBeVisible();
  await check(page, info, 'safety-blocked', errors);
});

test('safety: the reports only salt’s owner sees', async ({ page }, info) => {
  const errors = await open(page, '/reports');
  await expect(page.getByText('Crispy fried chicken cutlet')).toBeVisible();
  await check(page, info, 'safety-reports', errors);
  await page.getByText('Crispy fried chicken cutlet').click();
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'safety-one', errors, { background: false });
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByText('Kept. Report closed')).toBeVisible();
});
