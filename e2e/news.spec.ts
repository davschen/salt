import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('news: the bell, the list and the switches', async ({ page }, info) => {
  const errors = await open(page, '/');
  await page.waitForTimeout(800);
  await check(page, info, 'news-bell', errors, { background: false });
  await page.getByRole('button', { name: 'Notifications, new' }).click();
  await expect(page.getByRole('button', { name: /is on its way to your bank/ })).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'news-list', errors);
  await page.getByRole('button', { name: /replied to you/ }).click();
  // The recipe, with its comments up once it's there.
  await expect(page.getByText(/^\d+ comments$/)).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'news-reply', errors, { background: false });
  await page.goto('/notification-settings');
  await expect(page.getByText('New subscribers')).toBeVisible();
  await check(page, info, 'news-switches', errors);
});

test('news: asked after a follow', async ({ page }, info) => {
  const errors = await open(page, '/creator/c-maria');
  await page.getByRole('button', { name: 'Follow' }).click();
  await page.waitForTimeout(700);
  await check(page, info, 'news-ask-paid', errors, { background: false });
  await page.goto('/creator/c-theo');
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByText('Want to know when they post a recipe?')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'news-ask', errors, { background: false });
  await page.getByRole('button', { name: 'Tell me' }).click();
  await expect(page.getByText('You’ll hear when Theo cooks posts')).toBeVisible();
  await page.getByRole('button', { name: 'Options for Theo cooks' }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'news-off', errors, { background: false });
});

test('news: replying to a comment', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-chicken');
  await page
    .getByRole('button', { name: /comments?/i })
    .first()
    .click();
  await page
    .getByRole('button', { name: /^Reply to/ })
    .first()
    .click();
  await page.getByPlaceholder('Add a reply').fill('Yes, 12 minutes.');
  await page.waitForTimeout(500);
  await check(page, info, 'news-replying', errors, { background: false });
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('Yes, 12 minutes.')).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'news-replied', errors, { background: false });
});
