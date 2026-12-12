import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('creator: name, counts, follow, and your own page', async ({ page }, info) => {
  const errors = await open(page, '/creator/c-maria');
  await expect(page.getByText(/maria's kitchen/i)).toBeVisible();
  await expect(page.getByText('1 recipe · 41 subscribers')).toBeVisible();
  await check(page, info, 'creator-paid', errors);

  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();
  await check(page, info, 'creator-following', errors);

  const ownErrors = await open(page, '/creator/c-you');
  await expect(page.getByText('0 recipes · 0 subscribers')).toBeVisible();
  await check(page, info, 'creator-own', ownErrors);
});

test('search: empty hint and results', async ({ page }, info) => {
  const errors = await open(page, '/search');
  await expect(page.getByText('Try “chicken”, “miso” or “Priya”.')).toBeVisible();
  await check(page, info, 'search-empty', errors);

  await page.getByPlaceholder('Recipes, ingredients, creators').fill('miso');
  await expect(page.getByRole('link', { name: 'Open Miso glazed salmon' })).toBeVisible();
  await check(page, info, 'search-results', errors);
});

test('sign-in: empty form and missing-name guidance', async ({ page }, info) => {
  const errors = await open(page, '/sign-in');
  await expect(page.getByText(/join salt/i)).toBeVisible();
  await check(page, info, 'sign-in', errors);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Add your name first')).toBeVisible();
  await check(page, info, 'sign-in-missing-name', errors);
});
