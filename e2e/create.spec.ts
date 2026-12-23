import { expect, test, type Page } from '@playwright/test';

import { check, open } from './visual';

/** Picks the sample video and, unless told not to, waits for Salt to finish. */
async function pick(page: Page, finish = true) {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  if (finish) await expect(page.getByText('4 steps ready. Check the amounts.')).toBeVisible();
  return errors;
}

test('create: the overview fills itself in, step by step', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await expect(page.getByText('Recents')).toBeVisible();
  await check(page, info, 'create-camera-roll', errors);
  await page.getByRole('button', { name: 'Sample video, 3:24' }).click();
  await expect(page.getByText('Watching for steps')).toBeVisible();
  await check(page, info, 'create-working', errors);
  await expect(page.getByText(/^Writing step [234]/)).toBeVisible();
  await check(page, info, 'create-writing', errors);
  await expect(page.getByText('4 steps ready. Check the amounts.')).toBeVisible();
  await page.waitForTimeout(400);
  await check(page, info, 'create-overview', errors);
  await page.getByLabel('Step 1, what to do').scrollIntoViewIfNeeded();
  await page.getByLabel('Step 2, what to do').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await check(page, info, 'create-overview-steps', errors);
  await page.getByRole('button', { name: 'Step 2 options' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'create-step-menu', errors, { background: false });
});

test('create: fixing a step', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Watch Step 2' }).click();
  await expect(page.getByRole('button', { name: 'Adjust when step starts' })).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'create-step', errors, { background: false });
  await page.getByRole('button', { name: 'Adjust when step starts' }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'create-step-adjust', errors, { background: false });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Step 2 options' }).click();
  await page.getByText('Split this step').click();
  await expect(page.getByRole('button', { name: 'Split here' })).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'create-step-split', errors, { background: false });
});

test('create: paste, guesses and Paid', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Paste my recipe' }).click();
  await page.waitForTimeout(600);
  await check(page, info, 'create-paste', errors, { background: false });
  await page.mouse.click(190, 60); // outside the sheet
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('4 amounts are guesses. Check them?')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'create-guesses', errors, { background: false });
  await page.getByRole('button', { name: 'Check them' }).click();
  await page.waitForTimeout(700);
  await page.getByRole('radio', { name: /^Paid/ }).click();
  await expect(page.getByText('Paid recipes need payouts set up first.')).toBeVisible();
  await check(page, info, 'create-paid', errors);
});

test('create: preview', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Preview' }).click();
  await page.waitForTimeout(700);
  await check(page, info, 'create-preview', errors, { background: false });
});

test('create: Publish goes to Home at the uploading post', async ({ page }, info) => {
  // The sample upload's 200 ms ticks, a hundred times slower: it runs while Salt works.
  await page.addInitScript(() => {
    const every = window.setInterval;
    window.setInterval = ((f: TimerHandler, ms?: number) =>
      every(f, ms === 200 ? 20000 : ms)) as typeof window.setInterval;
  });
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('button', { name: 'Use them' }).click();
  await expect(page.getByText('Uploading…')).toBeInViewport({ ratio: 1 });
  await check(page, info, 'home-uploading', errors);
});

test('create: closing saves a draft, shown in Profile', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('Draft saved in your profile')).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(600);
  await check(page, info, 'draft-toast', errors);
  await page.getByRole('button', { name: 'View' }).click();
  const tile = page.getByRole('button', { name: 'Draft, No-water keema curry', exact: true });
  await expect(tile).toBeVisible();
  await tile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await check(page, info, 'profile-draft', errors);
  await tile.click();
  await expect(page.getByLabel('Title')).toHaveValue('No-water keema curry');
});
