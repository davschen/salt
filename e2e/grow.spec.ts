import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('create: the video at the top grows into the preview and back', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByText('Salt has watched your video')).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.waitForTimeout(700);
  await check(page, info, 'grow-working', errors, { background: false });
  await expect(page.getByText('4 steps ready')).toBeVisible();
  // What Salt says goes, and the sound button comes.
  await expect(page.getByRole('button', { name: 'Play your video with sound' })).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'grow-top', errors, { background: false });
  await page
    .getByRole('button', { name: 'Preview your video' })
    .click({ position: { x: 195, y: 200 } });
  await page.waitForTimeout(120);
  await page.screenshot({ path: info.outputPath(`grow-half-${info.project.name}.png`) });
  await page.waitForTimeout(700);
  await check(page, info, 'grow-full', errors, { background: false });
  await page.getByRole('button', { name: 'Close preview' }).click();
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/overview/);
  await check(page, info, 'grow-back', errors, { background: false });
});
