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
  await expect(page.getByText('Creators', { exact: true })).toBeVisible();
  await check(page, info, 'search-empty', errors, { allowUnnamed: 1 });

  // Typing a search is covered by the Jest tests: on the web the native header search field is
  // a collapsed stand-in from the navigation library.
});

test('sign-in: the email, the code, and a name for somebody new', async ({ page }, info) => {
  const errors = await open(page, '/sign-in');
  await expect(page.getByText(/your email\?/)).toBeVisible();
  await check(page, info, 'sign-in', errors);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Add your email')).toBeVisible();

  await page.getByPlaceholder('you@example.com').fill('you@example.com');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/We sent a code to/)).toBeVisible();
  await page.getByPlaceholder('From your email').fill('27351');
  await check(page, info, 'sign-in-code', errors);
  await page.getByPlaceholder('From your email').fill('27351846');
  await expect(page.getByText(/we call you\?/)).toBeVisible();
  await check(page, info, 'sign-in-name', errors);
  await page.setViewportSize({ width: 320, height: 568 });
  await check(page, info, 'sign-in-name-small', errors);
});

test('welcome: what somebody signed out sees, also on a small phone', async ({ page }, info) => {
  const errors = await open(page, '/welcome');
  await expect(page.getByRole('button', { name: 'Continue with email' })).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'welcome', errors, { background: false });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(400);
  await check(page, info, 'welcome-small', errors, { background: false });
});
