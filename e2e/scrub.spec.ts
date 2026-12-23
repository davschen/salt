import { expect, test, type Locator, type Page } from '@playwright/test';

import { check, open } from './visual';

/** Presses the bar and drags along it, from one part of its width to another; stays down. */
async function drag(page: Page, bar: Locator, from: number, to: number) {
  const box = (await bar.boundingBox())!;
  expect(box.height, 'room for a finger').toBeGreaterThanOrEqual(44);
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * from, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++)
    await page.mouse.move(box.x + box.width * (from + ((to - from) * i) / 10), y - i);
  await page.waitForTimeout(250);
  // Nothing else follows the finger: not the feed, nor a swipe back.
  const now = (await bar.boundingBox().catch(() => null)) ?? box;
  expect([Math.round(now.x), Math.round(now.y)]).toEqual([Math.round(box.x), Math.round(box.y)]);
}

test('scrub: over the whole video in the player', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-gnocchi');
  const bar = page.getByRole('slider', { name: 'Chapters' });
  await drag(page, bar, 0.1, 0.62);
  await expect(page.getByText(/^Step \d · \d:\d\d$/)).toBeVisible();
  await check(page, info, 'scrub-player', errors, { background: false });
  await page.mouse.up();
  await expect(page.getByText(/^Step \d · \d:\d\d$/)).toHaveCount(0);
  await expect(page.getByText('Intro', { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/recipe\/r-gnocchi/);
});

test('scrub: past the preview asks to subscribe', async ({ page }) => {
  await open(page, '/recipe/r-chicken');
  const bar = page.getByRole('slider', { name: 'Chapters' });
  const box = (await bar.boundingBox())!;
  await page.mouse.move(box.x + 6, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2, { steps: 10 });
  await expect(page.getByText('Subscribe for more')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByText('Subscribe for more')).toBeVisible();
});

test('scrub: inside one step in cook mode', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-gnocchi');
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await page.waitForTimeout(900);
  const bar = page.getByRole('slider', { name: 'Place in this step' });
  await drag(page, bar, 0.2, 0.75);
  await check(page, info, 'scrub-cook', errors, { background: false });
  await page.mouse.up();
  await expect(page.getByText(/^Step 1/).first()).toBeVisible();
  await page.waitForTimeout(400);
  await check(page, info, 'scrub-cook-after', errors, { background: false });
});
