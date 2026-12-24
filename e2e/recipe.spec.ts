import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('recipe: player, then the Overview in cook mode', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-gnocchi');
  await expect(page.getByText('Pork belly egg biscuit')).toBeVisible();
  await expect(page.getByText('Theo cooks')).toBeVisible();
  await check(page, info, 'recipe-player', errors, { background: false });

  await page.getByRole('button', { name: 'Start cooking' }).click();
  await page.getByRole('button', { name: /ingredients$/ }).click();
  await expect(page.getByText('cider vinegar')).toBeVisible();
  await check(page, info, 'recipe-overview', errors, { background: false });
});

test('recipe: comments sheet', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-chicken');
  await expect(page.getByText('Crispy fried chicken cutlet')).toBeVisible();
  await page.getByRole('button', { name: 'Comments' }).click();
  await expect(page.getByText('8 comments')).toBeVisible();
  await check(page, info, 'recipe-comments', errors, { background: false });
});

test('subscribe: plans', async ({ page }, info) => {
  const errors = await open(page, '/subscribe/c-maria');
  await expect(page.getByText("Maria's kitchen")).toBeVisible();
  await expect(page.getByText('$5 a month')).toBeVisible();
  await check(page, info, 'subscribe', errors);
});

test('recipe: a paid video stops after 10 seconds', async ({ page }, info) => {
  await page.clock.install();
  const errors = await open(page, '/recipe/r-chicken');
  await page.clock.runFor(6000);
  await expect(page.getByText('Subscribe for more')).toHaveCount(0);
  await page.clock.runFor(6000);
  await expect(page.getByText('Subscribe for more')).toBeVisible();
  await page.waitForTimeout(800);
  await check(page, info, 'recipe-paywall', errors, { background: false });
});
