import { expect, test, type Page } from '@playwright/test';

import { check, open } from './visual';

/** Step 2 of the sample recipe on its own, 0:40.8 long like the others. */
const start = async (page: Page) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByText('4 steps ready. Check the amounts.')).toBeVisible();
  await page.getByRole('button', { name: 'Watch Step 2' }).click();
  await expect(page.getByRole('button', { name: 'Adjust when step starts' })).toBeVisible();
  await page.waitForTimeout(600);
  return errors;
};

test('create: the video fills the screen and drags back down into its card', async ({ page }) => {
  const errors = await start(page);
  const video = page.getByRole('button', { name: 'Play or pause' });
  const card = (await video.boundingBox())!;
  await page.getByRole('button', { name: 'Full screen' }).click();
  await page.waitForTimeout(700);
  expect(await video.boundingBox()).toMatchObject({ x: 0, y: 0, ...page.viewportSize()! });

  await page.mouse.move(190, 300);
  await page.mouse.down();
  for (let y = 300; y <= 480; y += 12) await page.mouse.move(190, y);
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible();
  await page.waitForTimeout(1200);
  const landed = (await video.boundingBox())!;
  expect(Math.abs(landed.y - card.y) + Math.abs(landed.width - card.width)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('create: drag where a step starts by its bar', async ({ page }, info) => {
  const errors = await start(page);
  await page.getByRole('button', { name: 'Adjust when step starts' }).click();
  const bar = page.getByLabel('Start of Step 2');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  await page.waitForTimeout(400);
  const before = (await bar.boundingBox())!;
  const [x, y] = [before.x + before.width / 2, before.y + before.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let d = 0; d <= 60; d += 6) await page.mouse.move(x + d, y);
  await page.waitForTimeout(500); // resting: it stretches, and the bar stays under the thumb
  const held = (await bar.boundingBox())!;
  expect(Math.abs(held.x + held.width / 2 - (x + 60))).toBeLessThan(8); // less the few points before a drag counts
  await expect(page.getByText(/^0:00 \//)).toBeVisible(); // the video is at the moved start
  await check(page, info, 'create-drag-cut', errors, { background: false });
  await page.mouse.up();
  await page.waitForTimeout(1500);
  await expect(page.getByText(/^0:00 \//)).toBeHidden(); // and plays from there
});
