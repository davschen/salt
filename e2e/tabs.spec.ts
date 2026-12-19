import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('saves: empty state', async ({ page }, info) => {
  const errors = await open(page, '/saves');
  await expect(page.getByText('Keep recipes for later')).toBeVisible();
  await check(page, info, 'saves-empty', errors);
});

test('saves: with saved recipes', async ({ page }, info) => {
  const errors = await open(page, '/');
  await expect(page.getByText('Salt picks').first()).toBeVisible();

  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Unsave', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Unsave', exact: true })).toHaveCount(2);

  // The web stand-in of the native tab bar drops hidden labels: Saves is the second tab.
  await page.getByRole('tab').nth(1).click();
  await expect(page.getByText('2 recipes')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pork belly egg biscuit' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crispy fried chicken cutlet' })).toBeVisible();
  await check(page, info, 'saves-with-items', errors);
});

test('profile: top and bottom', async ({ page }, info) => {
  const errors = await open(page, '/profile');
  await expect(page.getByText('You', { exact: true })).toBeVisible();
  await check(page, info, 'profile-top', errors);

  await page.getByRole('button', { name: 'Sign out' }).scrollIntoViewIfNeeded();
  await check(page, info, 'profile-bottom', errors);
});

test('profile: signed out', async ({ page }, info) => {
  const errors = await open(page, '/profile');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Tap again to sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await check(page, info, 'profile-signed-out', errors);
});
