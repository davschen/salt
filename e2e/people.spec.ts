import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('creator: name, counts, follow, and your own page', async ({ page }, info) => {
  const errors = await open(page, '/creator/c-maria');
  await expect(page.getByText(/maria's kitchen/i)).toBeVisible();
  await expect(page.getByText('1 recipe · 41 subscribers')).toBeVisible();
  await check(page, info, 'creator-paid', errors);

  // Following opens the subscribe drawer; Not now keeps the follow.
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByText("You're following Maria's kitchen")).toBeVisible();
  await page.waitForTimeout(600); // let the sheet finish sliding in
  await check(page, info, 'creator-follow-drawer', errors, { background: false });
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByText("You're following Maria's kitchen")).toBeHidden();
  await page.waitForTimeout(600); // and its scrim to fade
  await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();
  await check(page, info, 'creator-following', errors);

  const ownErrors = await open(page, '/creator/c-you');
  await expect(page.getByText('0 recipes · 0 subscribers')).toBeVisible();
  await check(page, info, 'creator-own', ownErrors);
});

test('search: empty hint and results', async ({ page }, info) => {
  const errors = await open(page, '/search');
  await expect(page.getByText('Try “chicken”, “onigiri” or “Priya”.')).toBeVisible();
  await check(page, info, 'search-empty', errors, { allowUnnamed: 1 });

  // Typing a search is covered by the Jest tests: on the web the native header search field is
  // a collapsed stand-in from the navigation library.
});

test('sign-in: empty form and missing-name guidance', async ({ page }, info) => {
  const errors = await open(page, '/sign-in');
  await expect(page.getByText(/join salt/i)).toBeVisible();
  await check(page, info, 'sign-in', errors);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Add your name first')).toBeVisible();
  await check(page, info, 'sign-in-missing-name', errors);
});
