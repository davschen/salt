import { expect, test, type Page } from '@playwright/test';

import { check, open } from './visual';

const start = async (page: Page) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByLabel('Describe Intro')).toBeVisible();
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

test('create: the film strip stretches when a drag slows', async ({ page }) => {
  const errors = await start(page);
  const seconds = async () => {
    const [, m, s] = (await page.getByText(/ \/ 3:24/).textContent())!.match(/^(\d+):(\d+)/)!;
    return Number(m) * 60 + Number(s);
  };
  const y = page.viewportSize()!.height - 80;
  await page.mouse.move(300, y);
  await page.mouse.down();
  for (let x = 300; x >= 180; x -= 10) await page.mouse.move(x, y);
  const quick = await seconds();
  await page.waitForTimeout(600); // resting: it stretches
  for (let x = 180; x >= 60; x -= 2) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(25);
  }
  const careful = (await seconds()) - quick;
  await page.mouse.up();
  expect(quick).toBeGreaterThan(10);
  expect(careful).toBeLessThan(quick / 3);
  expect(errors).toEqual([]);
});

test('create: drag a cut by its bar, and merge two steps', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page
    .getByLabel('Your recipe')
    .fill('Bread\n2 cups flour\nMix the flour and water.\nKnead.\nBake.');
  await page.getByRole('button', { name: 'Make steps' }).click();
  await expect(page.getByText('We split your video.')).toBeVisible({ timeout: 10000 });
  const bar = page.getByLabel('Start of Step 1');
  await page.getByRole('button', { name: 'Step 1' }).evaluate((e) => (e as HTMLElement).click());
  await page.waitForTimeout(400);
  const before = (await bar.boundingBox())!;
  const [x, y] = [before.x + before.width / 2, before.y + before.height / 2];
  await expect(page.getByText('0:51 / 3:24')).toBeVisible();
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let d = 0; d <= 60; d += 6) await page.mouse.move(x + d, y);
  await page.waitForTimeout(500); // resting: it stretches, and the bar stays under the thumb
  const held = (await bar.boundingBox())!;
  expect(Math.abs(held.x + held.width / 2 - (x + 60))).toBeLessThan(8); // less the few points before a drag counts
  await expect(page.getByText('0:51 / 3:24')).toBeHidden(); // the video is at the moved cut
  await check(page, info, 'create-drag-cut', errors, { background: false });
  await page.mouse.up();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Play or pause' }).click();

  // Out of sight, so clicked without a touch; the first only ends the drag.
  await page.getByRole('button', { name: 'Step 2' }).evaluate((e) => (e as HTMLElement).click());
  await page.getByRole('button', { name: 'Step 2' }).evaluate((e) => (e as HTMLElement).click());
  await page.getByRole('button', { name: 'Unsplit Step 2' }).click();
  await expect(page.getByText('Merge with which step?')).toBeVisible();
  await page.waitForTimeout(400);
  await check(page, info, 'create-merge', errors, { background: false });
  await page.getByRole('button', { name: 'Step 3' }).click();
  await expect(page.getByLabel('Describe Step 2')).toHaveValue('Knead. Bake.');
  await check(page, info, 'create-merged', errors, { background: false });
});
