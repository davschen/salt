import { expect, test } from '@playwright/test';

import { check, open } from './visual';

test('hold: only the video, frozen in the middle, twice as fast at a side', async ({
  page,
}, info) => {
  const errors = await open(page, '/recipe/r-gnocchi');
  const bar = page.getByRole('slider', { name: 'Chapters' });
  const title = page.getByText('Pork belly egg biscuit');
  await expect(title).toBeVisible();
  const seen = () =>
    title.evaluate((e) => {
      let shown = 1;
      for (let at: Element | null = e; at; at = at.parentElement)
        shown *= Number(getComputedStyle(at).opacity);
      return shown;
    });
  await page.mouse.move(200, 200);
  await page.mouse.down();
  await page.waitForTimeout(600);
  expect(await seen()).toBeLessThan(0.05);
  await page.screenshot({ path: info.outputPath(`hold-middle-${info.project.name}.png`) });
  // Moving meanwhile takes you nowhere.
  await page.mouse.move(330, 320, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(await seen()).toBeGreaterThan(0.95);
  await expect(page).toHaveURL(/recipe\/r-gnocchi/);
  await expect(bar).toBeVisible();

  await page.mouse.move(375, 300);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await expect(page.getByText('2×')).toBeVisible();
  await page.screenshot({ path: info.outputPath(`hold-side-${info.project.name}.png`) });
  await page.mouse.up();
  await expect(page.getByText('2×')).toBeHidden();
  // Not a tap too: at most the intro ran out, not a chapter on.
  await expect(page.getByText(/^(Intro|Step 1)$/)).toBeVisible();
  // Over the words as well.
  const box = (await title.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(600);
  expect(await seen()).toBeLessThan(0.05);
  await page.mouse.up();
  await page.waitForTimeout(400);
  await check(page, info, 'hold-after', errors, { background: false });
});
