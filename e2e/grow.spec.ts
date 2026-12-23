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
  // To the right it comes loose, over the recipe it came from, and flies home.
  await page
    .getByRole('button', { name: 'Preview your video' })
    .click({ position: { x: 195, y: 200 } });
  await page.waitForTimeout(700);
  await page.mouse.move(120, 300);
  await page.mouse.down();
  for (let d = 0; d <= 160; d += 10) await page.mouse.move(120 + d, 300 + d / 4);
  await page.waitForTimeout(200);
  await page.screenshot({ path: info.outputPath(`grow-loose-${info.project.name}.png`) });
  await page.mouse.up();
  await page.waitForTimeout(110);
  await page.screenshot({ path: info.outputPath(`grow-flying-${info.project.name}.png`) });
  await page.waitForTimeout(1200);
  await expect(page).toHaveURL(/overview/);
  await check(page, info, 'grow-landed', errors, { background: false });
  // Down does the same.
  await page
    .getByRole('button', { name: 'Preview your video' })
    .click({ position: { x: 195, y: 200 } });
  await page.waitForTimeout(700);
  await page.mouse.move(150, 200);
  await page.mouse.down();
  for (let d = 0; d <= 180; d += 10) await page.mouse.move(150, 200 + d);
  await page.waitForTimeout(200);
  await page.screenshot({ path: info.outputPath(`grow-down-${info.project.name}.png`) });
  await page.mouse.up();
  await page.waitForTimeout(1200);
  await expect(page).toHaveURL(/overview/);
  // The buttons step aside while you type, and come back.
  await page.getByLabel('Title').focus();
  await expect(page.getByRole('button', { name: 'Publish' })).toBeHidden();
  await page.getByLabel('Title').blur();
  await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
});
