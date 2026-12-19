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
