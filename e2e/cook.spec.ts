import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('cook: a step and the finish view', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-gnocchi');
  await expect(page.getByRole('button', { name: 'Go to step 1' })).toBeVisible();
  await check(page, info, 'cook-overview', errors, { background: false });
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await check(page, info, 'cook-step', errors, { background: false });

  for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Step 5 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Overview' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'cook-overview-started', errors, { background: false });
  await page.getByRole('button', { name: 'Back to step 5' }).click();
  await page.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByText('Nice.')).toBeVisible();
  await check(page, info, 'cook-finish', errors, { background: false });
});

test('cook: a recipe with waits says how long it takes', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-focaccia');
  await expect(page.getByText('6 steps · 6 h 55 min')).toBeVisible();
  await check(page, info, 'cook-timed-overview', errors, { background: false });
});

test('cook: timers, from starting one to it being done', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T15:00:00') });
  const errors = await open(page, '/cook/r-focaccia');
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await check(page, info, name, errors, { background: false });
  };
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await shot('timer-ready');
  await page.getByRole('button', { name: 'Start 45 min' }).click();
  await expect(page.getByText('While you wait')).toBeVisible();
  await shot('timer-running');

  await page.getByRole('button', { name: /^Step 4\. / }).click();
  await expect(page.getByText('Step 4 of 6')).toBeVisible();
  await shot('timer-pill');
  await page.clock.fastForward('44:20');
  await shot('timer-pill-due');
  await page.getByRole('button', { name: /^Dough, / }).click();
  await expect(page.getByText('Timers')).toBeVisible();
  await shot('timer-sheet');
  await page.getByRole('button', { name: /^Dough, step 1/ }).click();
  await expect(page.getByText('Step 1 of 6')).toBeVisible();
  await shot('timer-due');
  await page.getByRole('button', { name: 'Overview' }).click();
  await shot('timer-overview');
  await page.getByRole('button', { name: 'Back to timer' }).click();
  await page.getByRole('button', { name: /^Step 4\. / }).click();
  await page.clock.fastForward('01:00');
  await shot('timer-banner');
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await expect(page.getByText('Reference from video')).toBeVisible();
  await shot('timer-done');
});
