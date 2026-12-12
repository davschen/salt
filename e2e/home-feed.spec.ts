import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('home feed: top, middle, cooked-it sheet, and end of feed', async ({ page }, info) => {
  const errors = await open(page, '/');
  await expect(page.getByText('Salt picks')).toBeVisible();
  await check(page, info, 'home-feed-top', errors);

  await page.getByRole('button', { name: 'Who cooked it' }).nth(1).click();
  await expect(page.getByText('Photos first.', { exact: false })).toBeVisible();
  await check(page, info, 'home-feed-cooked-sheet', errors, { background: false });
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('Photos first.', { exact: false })).toBeHidden();

  await page.getByRole('button', { name: 'Open Miso glazed salmon' }).scrollIntoViewIfNeeded();
  await expect(page.getByText('New on salt')).toBeVisible();
  await check(page, info, 'home-feed-middle', errors);

  await page.getByText('Make the next one').scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('button', { name: 'Make the next one: start a new recipe' }),
  ).toBeVisible();
  await check(page, info, 'home-feed-end', errors);
});
