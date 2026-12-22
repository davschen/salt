import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('create: camera roll, chapters, details and details with Paid selected', async ({
  page,
}, info) => {
  const errors = await open(page, '/gallery');
  await expect(page.getByText('Recents')).toBeVisible();
  await check(page, info, 'create-camera-roll', errors);

  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByRole('button', { name: 'Describe Intro' })).toBeVisible();
  await check(page, info, 'create-chapters', errors, { background: false });

  await page.getByRole('button', { name: 'Describe Intro' }).click();
  await page
    .getByPlaceholder('The whole recipe in one sentence (required)')
    .fill('Whisk everything together.');
  await page.getByRole('button', { name: 'Done' }).last().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Title *')).toBeVisible();
  await check(page, info, 'create-details', errors);

  await page.getByRole('radio', { name: /^Paid/ }).click();
  await expect(page.getByText('Paid recipes need payouts set up first.')).toBeVisible();
  await check(page, info, 'create-details-paid', errors);
});

test('create: split, then describe with the video playing', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByRole('button', { name: 'Describe Intro' })).toBeVisible();
  await page.getByRole('button', { name: 'Play or pause' }).click();
  await page.waitForTimeout(5000);
  await page.getByRole('button', { name: 'Split' }).first().click();
  await expect(page.getByPlaceholder('The whole recipe in one sentence (required)')).toBeVisible();
  await check(page, info, 'create-describe', errors, { background: false });
  await page.getByRole('button', { name: 'Done' }).last().click();
  await page.getByRole('button', { name: 'Step 1' }).click();
  await check(page, info, 'create-chapters-split', errors, { background: false });
});

test('create: long text scrolls and the video keeps its height', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.setViewportSize({ width: 390, height: 540 }); // the room a keyboard leaves
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Describe Intro' }).click();
  await page.getByRole('checkbox', { name: 'Video has an introduction' }).click();
  await page
    .getByPlaceholder('Ingredients for this step, one per line (optional)')
    .fill('1 shrimp\n2 pasta\neel, 4\nsalt\npepper\noil\nlemon\nbutter');
  const video = await page.getByRole('button', { name: 'Play or pause' }).boundingBox();
  expect(video!.height).toBeGreaterThanOrEqual(540 * 0.26 - 1);
  await expect(page.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
  await check(page, info, 'create-describe-long', errors, { background: false });
});
