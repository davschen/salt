import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('calendar: week view, anytime and grocery list', async ({ page }, info) => {
  const errors = await open(page, '/calendar');
  await expect(page.getByText('Pork belly egg biscuit').first()).toBeVisible();
  await expect(page.getByText('Grocery list')).toBeVisible();
  await check(page, info, 'calendar-week', errors);

  await page.getByRole('radio', { name: 'Month' }).click();
  await check(page, info, 'calendar-month', errors);

  await page.getByText('Grocery list').scrollIntoViewIfNeeded();
  await check(page, info, 'calendar-groceries', errors, { background: false });
});

test('calendar: the drawer from Home shows where a recipe is planned', async ({ page }, info) => {
  const errors = await open(page, '/');
  await expect(page.getByText('Pork belly egg biscuit').first()).toBeVisible();
  // The sample calendar already holds the free recipes: the button opens the drawer there.
  await page.getByRole('button', { name: 'On your calendar', exact: true }).first().click();
  await expect(page.getByText(/^(Dinner|Lunch|Breakfast) · /)).toBeVisible();
  await check(page, info, 'calendar-drawer', errors, { background: false });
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
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Continue with email' })).toBeVisible();
  await check(page, info, 'profile-signed-out', errors, { background: false });
});

test('earnings: price and free trial', async ({ page }, info) => {
  const errors = await open(page, '/earnings');
  await expect(page.getByRole('button', { name: /^Price/ })).toBeVisible();
  await page.getByRole('button', { name: 'Free trial, None' }).click();
  await check(page, info, 'earnings-price', errors);

  await page.getByRole('button', { name: 'Price, $7 a month' }).click();
  await expect(page.getByRole('radio', { name: 'Custom' })).toBeVisible();
  await check(page, info, 'earnings-price-sheet', errors, { background: false });
});

test('subscribers: list and export', async ({ page }, info) => {
  const errors = await open(page, '/subscribers');
  await expect(page.getByText('ana.ruiz@example.com')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export as CSV' })).toBeVisible();
  await check(page, info, 'subscribers', errors);
});

test('emails: new-recipe email settings', async ({ page }, info) => {
  const errors = await open(page, '/emails');
  await expect(page.getByText('New recipes from', { exact: true })).toBeVisible();
  await check(page, info, 'emails', errors);
});
