import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('recipe: player, then the full recipe in cook mode', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-gnocchi');
  await expect(page.getByText('Pork belly egg biscuit')).toBeVisible();
  await expect(page.getByText('Theo cooks')).toBeVisible();
  await check(page, info, 'recipe-player', errors, { background: false });

  await page.getByRole('button', { name: 'Start cooking' }).click();
  await page.getByRole('button', { name: 'Full recipe' }).click();
  await expect(page.getByText('Ingredients')).toBeVisible();
  await expect(page.getByText('Steps')).toBeVisible();
  await check(page, info, 'recipe-sheet', errors, { background: false });
});

test('recipe: comments sheet', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-chicken');
  await expect(page.getByText('Crispy fried chicken cutlet')).toBeVisible();
  await page.getByRole('button', { name: 'Comments' }).click();
  await expect(page.getByText('3 comments')).toBeVisible();
  await check(page, info, 'recipe-comments', errors, { background: false });
});

test('subscribe: plans', async ({ page }, info) => {
  const errors = await open(page, '/subscribe/c-maria');
  await expect(page.getByText("Maria's kitchen")).toBeVisible();
  await expect(page.getByText('$5 a month')).toBeVisible();
  await check(page, info, 'subscribe', errors);
});
