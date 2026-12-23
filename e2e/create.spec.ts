import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('create: camera roll, chapters, details and details with Paid selected', async ({
  page,
}, info) => {
  const errors = await open(page, '/gallery');
  await expect(page.getByText('Recents')).toBeVisible();
  await check(page, info, 'create-camera-roll', errors);

  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByLabel('Describe Intro')).toBeVisible();
  await check(page, info, 'create-chapters', errors, { background: false });
  await page.getByRole('button', { name: 'Full screen' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'create-full-screen', errors, { background: false });
  await page.getByRole('button', { name: 'Close full screen' }).click();

  await page.getByLabel('Describe Intro').click();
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
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByLabel('Describe Intro')).toBeVisible();
  await page.getByRole('button', { name: 'Play or pause' }).click();
  await page.waitForTimeout(5000);
  await page.getByRole('button', { name: 'Split' }).first().click();
  await expect(page.getByPlaceholder('The whole recipe in one sentence (required)')).toBeVisible();
  await check(page, info, 'create-describe', errors, { background: false });
  await page.getByRole('button', { name: 'Done' }).last().click();
  await page.getByRole('button', { name: 'Step 1' }).click();
  await check(page, info, 'create-chapters-split', errors, { background: false });
});

test('create: ingredients sort into rows that scroll, and the video keeps its height', async ({
  page,
}, info) => {
  const errors = await open(page, '/gallery');
  await page.setViewportSize({ width: 390, height: 540 }); // the room a keyboard leaves
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByLabel('Describe Intro').click();
  await page.getByRole('checkbox', { name: 'Video has an introduction' }).click();
  await page
    .getByLabel('Describe Step 1')
    .fill('Bring a big pot of well salted water to the boil and cook the pasta until just firm.');
  const field = page.getByLabel('Add an ingredient');
  await field.fill('1 1/2 cups flour\n2 eggs\neel, 4\nsalt\npepper\noil\nlemon');
  const video = await page.getByRole('button', { name: 'Play or pause' }).boundingBox();
  expect(video!.height).toBeGreaterThanOrEqual(540 * 0.25 - 1);
  await expect(page.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
  await expect(field).toBeInViewport({ ratio: 1 });
  await check(page, info, 'create-ingredients', errors, { background: false });

  await field.fill('2 pasta');
  await field.press('Enter');
  await expect(page.getByRole('button', { name: 'Just 2' })).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(400);
  await check(page, info, 'create-ingredients-unit', errors, { background: false });
  await page.getByRole('button', { name: 'cups', exact: true }).click();
  await field.fill('butter');
  await page.waitForTimeout(400);
  await check(page, info, 'create-ingredients-typing', errors, { background: false });
  await field.press('Enter');
  await page.getByRole('button', { name: 'Edit eel, 4' }).click();
  await expect(page.getByLabel('Change the ingredient')).toHaveValue('4 eel');
  await page.waitForTimeout(500);
  await expect(page.getByRole('button', { name: 'Edit eel, 4' })).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(400);
  await check(page, info, 'create-ingredients-edit', errors, { background: false });
});

test('create: Publish goes to Home at the uploading post', async ({ page }, info) => {
  // The sample upload's 200 ms ticks, ten times slower: it was sometimes over before we looked.
  await page.addInitScript(() => {
    const every = window.setInterval;
    window.setInterval = ((f: TimerHandler, ms?: number) =>
      every(f, ms === 200 ? 2000 : ms)) as typeof window.setInterval;
  });
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByLabel('Describe Intro').click();
  await page.getByPlaceholder('The whole recipe in one sentence (required)').fill('Lemon soup.');
  await page.getByRole('button', { name: 'Done' }).last().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByPlaceholder('Name your recipe').fill('Lemon soup');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Uploading…')).toBeInViewport({ ratio: 1 });
  await check(page, info, 'home-uploading', errors);
});

test('create: closing saves a draft, shown in Profile', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByLabel('Describe Intro').fill('Lemon soup.');
  await page.getByRole('button', { name: 'Done' }).last().click();
  await page.waitForTimeout(400);
  await check(page, info, 'create-close', errors, { background: false });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('Draft saved in your profile')).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(600);
  await check(page, info, 'draft-toast', errors);
  await page.getByRole('button', { name: 'View' }).click();
  const tile = page.getByRole('button', { name: 'Draft, Lemon soup.', exact: true });
  await expect(tile).toBeVisible();
  await tile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await check(page, info, 'profile-draft', errors);
  await tile.click();
  await expect(page.getByLabel('Describe Intro')).toHaveValue('Lemon soup.');
});

test('create: details lists the timers read from the steps', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('checkbox', { name: 'Video has an introduction' }).click();
  await page
    .getByLabel('Describe Step 1')
    .fill('Stretch and fold once every 45 minutes, repeat 4 times');
  await page.getByRole('button', { name: 'Done' }).last().click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByText('How long after the last fold?').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await check(page, info, 'create-timers', errors);
  await page.getByRole('button', { name: /^Step 1, Fold/ }).click();
  await page.waitForTimeout(600);
  await check(page, info, 'create-timer-edit', errors, { background: false });
});

test('create: paste a recipe, and it becomes steps', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByLabel('Your recipe')).toBeVisible();
  await check(page, info, 'create-recipe', errors);
  await page
    .getByLabel('Your recipe')
    .fill(
      [
        'Crispy chili oil eggs',
        '2 tbsp chili oil',
        '2 eggs',
        '1 tbsp yogurt',
        'Heat the chili oil in a pan until it sizzles.',
        'Crack in the eggs and baste for 3 minutes, until the edges are crispy.',
        'Smear toast with yogurt and put the eggs on top.',
      ].join('\n'),
    );
  await page.waitForTimeout(200);
  await check(page, info, 'create-recipe-written', errors);
  await page.getByRole('button', { name: 'Make steps' }).click();
  await expect(page.getByText('Step 2')).toBeVisible();
  await check(page, info, 'create-recipe-reading', errors);
  await expect(page.getByLabel('Describe Intro')).toBeVisible();
  await expect(page.getByText('Splitting your video')).toBeVisible();
  await check(page, info, 'create-splitting', errors, { background: false });
  await expect(page.getByText('We split your video.')).toBeVisible();
  await check(page, info, 'create-split-done', errors, { background: false });
  await page.getByRole('button', { name: 'Step 2' }).click();
  await expect(page.getByText('Check this cut')).toBeVisible();
  await check(page, info, 'create-split-check', errors, { background: false });
});

test('create: estimated amounts are marked, and off until you say so', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await page.getByLabel('Your recipe').fill('Garlic oil\nWarm the oil.\nAdd the garlic.');
  await page.getByRole('button', { name: 'Make steps' }).click();
  await expect(page.getByText('We split your video and added ingredients.')).toBeVisible();
  await page.getByRole('button', { name: 'Step 1' }).click();
  await expect(page.getByText('About 2 tbsp')).toBeVisible();
  await check(page, info, 'create-estimates', errors, { background: false });
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Use estimated amounts')).toBeVisible();
  await page.getByText('Who can watch').scrollIntoViewIfNeeded();
  await check(page, info, 'create-estimates-details', errors);
});
