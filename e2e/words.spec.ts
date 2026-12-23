import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('player: the rest of a step writes itself in', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-gnocchi');
  await expect(page.getByRole('button', { name: /^Step 1\. / })).toBeVisible({ timeout: 15_000 });
  // Paused, so the step stays.
  await page.getByRole('button', { name: 'Play or pause' }).click({ position: { x: 195, y: 200 } });
  await page.waitForTimeout(600);
  await check(page, info, 'words-closed', errors, { background: false });
  const step = page.getByRole('button', { name: /^Step 1\. / });
  await step.click();
  for (const at of [60, 140, 240]) {
    await page.waitForTimeout(40);
    await page.screenshot({ path: info.outputPath(`words-${at}-${info.project.name}.png`) });
  }
  await page.waitForTimeout(900);
  await check(page, info, 'words-open', errors, { background: false });
  await step.click();
  await page.waitForTimeout(600);
  await check(page, info, 'words-closed-again', errors, { background: false });
});
