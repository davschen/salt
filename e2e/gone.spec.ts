import { expect, test } from '@playwright/test';

import { check, open } from './visual';

for (const [name, url, says] of [
  ['recipe', '/recipe/nope', 'This recipe isn’t here anymore'],
  ['cook', '/cook/nope', 'This recipe isn’t here anymore'],
  ['creator', '/creator/nobody', 'This page isn’t here anymore'],
  ['subscribe', '/subscribe/nobody', 'This page isn’t here anymore'],
  ['address', '/not/a/page', 'This page isn’t here anymore'],
])
  test(`gone: ${name} says so, with a way out`, async ({ page }, info) => {
    const errors = await open(page, url);
    await expect(page.getByText(says)).toBeVisible();
    await check(page, info, `gone-${name}`, errors, { background: false });
    await page.getByRole('button', { name: 'Go to Home' }).last().click();
    await expect(page.getByText('Pork belly egg biscuit').first()).toBeVisible();
  });
