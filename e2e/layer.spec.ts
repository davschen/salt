import { expect, test, type Page } from '@playwright/test';

import { check, open, pageWasLive } from './visual';

const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true });

test('home: a recipe grows out of its picture and flies back', async ({ page }, info) => {
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(`${name}-${info.project.name}.png`) });
  const errors = await open(page, '/');
  const card = page.getByRole('link', { name: 'Open Pork belly egg biscuit' });
  await card.click();
  await page.waitForTimeout(260);
  await shot('layer-half');
  await expect(page.getByRole('button', { name: 'Start cooking' })).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'layer-open', errors, { background: false });

  // To the right it comes loose, over Home.
  await page.mouse.move(120, 300);
  await page.mouse.down();
  for (let d = 0; d <= 160; d += 10) await page.mouse.move(120 + d, 300 + d / 4);
  await page.waitForTimeout(200);
  await shot('layer-loose');
  await page.mouse.up();
  await page.waitForTimeout(110);
  await shot('layer-flying');
  await page.waitForTimeout(900);
  await expect(page.getByRole('button', { name: 'Start cooking' })).toHaveCount(0);
  await check(page, info, 'layer-home', errors);

  // A small, slow drag goes nowhere.
  await card.click();
  await expect(back(page)).toBeVisible();
  await page.waitForTimeout(700);
  await page.mouse.move(120, 300);
  await page.mouse.down();
  for (let d = 0; d <= 40; d += 4) await page.mouse.move(120 + d, 300);
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(700);
  await expect(page.getByRole('button', { name: 'Start cooking' })).toBeVisible();

  // The creator opens over it, and you come back to it.
  await page.getByRole('link', { name: "Theo cooks's page" }).last().click();
  await expect(page.getByText('Brunch, butter, and patience.')).toBeVisible();
  await page.waitForTimeout(700);
  await shot('layer-creator');
  // Off again under a finger, halfway and then all the way.
  await page.mouse.move(60, 200);
  await page.mouse.down();
  for (let d = 0; d <= 200; d += 10) await page.mouse.move(60 + d, 200);
  await page.waitForTimeout(150);
  await shot('layer-creator-halfway');
  await page.mouse.up();
  await expect(page.getByText('Brunch, butter, and patience.')).toHaveCount(0);
  await page.waitForTimeout(400);
  await shot('layer-creator-gone');
  await expect(page.getByRole('button', { name: 'Start cooking' })).toBeVisible();
  await check(page, info, 'layer-again', errors, { background: false });
  await back(page).click();
  await page.waitForTimeout(700);
  await expect(page.getByRole('button', { name: 'Start cooking' })).toHaveCount(0);
});

test('profile: a recipe grows out of its tile and flies back', async ({ page }, info) => {
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(`${name}-${info.project.name}.png`) });
  // Post one first: the sample has none of yours.
  await pageWasLive(page);
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('4 steps ready')).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('button', { name: 'Use them' }).click();
  await expect(page.getByRole('link', { name: 'Open No-water keema curry' }).first()).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole('tab', { name: 'Profile' }).click();
  const tile = page.getByRole('button', { name: 'No-water keema curry', exact: true }).last();
  await tile.scrollIntoViewIfNeeded();
  await tile.click();
  await page.waitForTimeout(230);
  await shot('tile-half');
  await expect(page.getByRole('button', { name: 'Start cooking' })).toBeVisible();
  await page.waitForTimeout(700);
  await page.mouse.move(120, 300);
  await page.mouse.down();
  for (let d = 0; d <= 160; d += 10) await page.mouse.move(120 + d, 300 + d / 4);
  await page.waitForTimeout(200);
  await shot('tile-loose');
  await page.mouse.up();
  await page.waitForTimeout(110);
  await shot('tile-flying');
  await page.waitForTimeout(900);
  await check(page, info, 'tile-home', errors);
});

for (const [where, url, name] of [
  ['creator', '/creator/c-maria', 'Crispy fried chicken cutlet'],
  ['news', '/notifications', /Theo cooks posted/],
  ['calendar', '/calendar', /^Pork belly egg biscuit/],
] as const)
  test(`${where}: a recipe grows out of its picture and flies back`, async ({ page }, info) => {
    const shot = (what: string) =>
      page.screenshot({ path: info.outputPath(`${where}-${what}-${info.project.name}.png`) });
    const errors = await open(page, url);
    const picture = page.getByRole('button', { name }).or(page.getByRole('link', { name })).first();
    await picture.click();
    await page.waitForTimeout(210);
    await shot('half');
    await expect(page.getByRole('button', { name: 'Start cooking' })).toBeVisible();
    await page.waitForTimeout(700);
    await page.mouse.move(120, 300);
    await page.mouse.down();
    for (let d = 0; d <= 160; d += 10) await page.mouse.move(120 + d, 300 + d / 4);
    await page.waitForTimeout(200);
    await shot('loose');
    await page.mouse.up();
    await page.waitForTimeout(160);
    await shot('flying');
    await page.waitForTimeout(900);
    await expect(page.getByRole('button', { name: 'Start cooking' })).toHaveCount(0);
    // Only Home is a feed: here, up takes it off too.
    await picture.click();
    await expect(page.getByRole('button', { name: 'Start cooking' })).toBeVisible();
    await page.waitForTimeout(700);
    await page.mouse.move(150, 420);
    await page.mouse.down();
    for (let d = 0; d <= 160; d += 10) await page.mouse.move(150, 420 - d);
    await page.mouse.up();
    await page.waitForTimeout(1000);
    await expect(page.getByRole('button', { name: 'Start cooking' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
