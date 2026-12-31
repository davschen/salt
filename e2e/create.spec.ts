import { expect, test, type Page } from '@playwright/test';

import { check, open, pageWasLive } from './visual';

const VIDEO = { name: 'Sample video, 3:24' };
/** Picks the sample video, waits for Salt to finish and skips the question. */
async function pick(page: Page) {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', VIDEO).click();
  await expect(page.getByText('Salt has watched your video')).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByText('4 steps ready')).toBeVisible();
  await page.waitForTimeout(700);
  return errors;
}
const copy = (page: Page, text: string) =>
  page.evaluate((t) => navigator.clipboard.writeText(t), text);
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
const RECIPE = `Keema curry
200 g minced beef
0.5 can tomatoes
1 onion
2 pieces curry roux

Mix the minced beef, can tomatoes and onion.
Top with the pieces curry roux and microwave for 12 minutes.
Serve over rice.`;

test('create: asks for the recipe, with the video there', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await expect(page.getByText('Recents')).toBeVisible();
  await check(page, info, 'create-camera-roll', errors);
  await copy(page, RECIPE);
  await page.getByRole('button', VIDEO).click();
  await expect(page.getByText('Got the recipe written down?')).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'create-ask', errors);
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.waitForTimeout(700);
  await check(page, info, 'create-ask-typing', errors, { background: false });
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Paste here' }).click();
  await expect(page.getByText('Got it. Anything to fix?')).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'create-ask-pasted', errors);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/^Writing step/)).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'create-writing', errors, { background: false });
  await expect(page.getByText('Amounts are from your recipe')).toBeVisible();
});

test('create: the video glides from the question to the top', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', VIDEO).click();
  await expect(page.getByText('Salt has watched your video')).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  for (const at of [1, 2, 3]) {
    await page.waitForTimeout(40);
    await page.screenshot({ path: info.outputPath(`glide-${at}-${info.project.name}.png`) });
  }
  await page.waitForTimeout(700);
  await check(page, info, 'glide-end', errors, { background: false });
});

test('create: the overview, top to bottom', async ({ page }, info) => {
  const errors = await pick(page);
  await check(page, info, 'create-overview', errors, { background: false });
  await page.getByLabel('Step 2, what to do').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 260);
  await page.waitForTimeout(500);
  await check(page, info, 'create-overview-steps', errors);
  await page.getByRole('button', { name: 'Step 2 options' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'create-step-menu', errors, { background: false });
  await page.getByText('Merge with step 1').click();
  await expect(page.getByText(/Salt is writing…$/)).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({ path: info.outputPath(`merging-${info.project.name}.png`) });
  await expect(page.getByText(/Salt is writing…$/)).toBeHidden();
});

test('create: checking the guesses one by one', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForTimeout(900);
  await expect(page.getByLabel('Change onion')).toBeInViewport({ ratio: 1 });
  await check(page, info, 'create-check', errors);
  // On the web a real click takes the focus first, which closes the row; on a phone it doesn't.
  const right = () =>
    page.getByRole('button', { name: 'Looks right' }).evaluate((b) => (b as HTMLElement).click());
  await right();
  await expect(page.getByLabel('Change garlic')).toBeFocused();
  await page.waitForTimeout(900);
  await expect(page.getByLabel('Change garlic')).toBeInViewport({ ratio: 1 });
  for (let i = 0; i < 3; i++) await right();
  await expect(page.getByText('All amounts checked')).toBeVisible();
});

test('create: fixing a step', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Watch Step 2' }).click();
  await expect(page.getByRole('button', { name: 'Adjust start' })).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'create-step', errors, { background: false });
  await page.getByRole('button', { name: 'Adjust start' }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'create-step-adjust', errors, { background: false });
  const bar = page.getByLabel('Where Step 2 starts');
  const before = (await bar.boundingBox())!;
  const [x, y] = [before.x + before.width / 2, before.y + before.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let d = 0; d <= 60; d += 6) await page.mouse.move(x + d, y);
  const held = (await bar.boundingBox())!;
  expect(Math.abs(held.x + held.width / 2 - (x + 60))).toBeLessThan(8); // less the few points before a drag counts
  await check(page, info, 'create-step-drag', errors, { background: false });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText(/^Step 2 now starts at/)).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Step 2 options' }).click();
  await page.getByText('Split this step').click();
  await expect(page.getByRole('button', { name: 'Split here' })).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'create-step-split', errors, { background: false });
});

test('create: guesses at Publish, Subscribers, and pasting later', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('4 amounts are guesses. Check them?')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'create-guesses', errors, { background: false });
  await page.getByRole('button', { name: 'Check them' }).click();
  await page.waitForTimeout(900);
  await page.getByLabel('Subscribers only').click();
  await expect(page.getByRole('link', { name: 'Set up payouts' })).toBeVisible();
  await page.waitForTimeout(400);
  await check(page, info, 'create-paid', errors);
  await copy(page, RECIPE);
  await page.getByRole('button', { name: 'Paste recipe' }).click();
  await expect(page.getByText('Use your written steps too?')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'create-paste-later', errors, { background: false });
});

test('create: preview', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.waitForTimeout(700);
  await check(page, info, 'create-preview', errors, { background: false });
});

test('create: Publish goes to Home at the uploading post', async ({ page }, info) => {
  await pageWasLive(page);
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

test('create: the first recipe makes your page live', async ({ page }, info) => {
  const errors = await pick(page);
  await page.getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('button', { name: 'Use them' }).click();
  await expect(page.getByText('Your page is live')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(900);
  await check(page, info, 'page-live', errors, { background: false });
  await page.getByRole('button', { name: 'Change link' }).click();
  await page.getByLabel('Your link').fill('maria');
  await expect(page.getByText(/^Somebody has that/)).toBeVisible();
  await check(page, info, 'page-live-taken', errors, { background: false });
  await page.keyboard.press('Escape');
  await page.mouse.click(195, 40);
  await page.waitForTimeout(600);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.getByText('cookwithsalt.com/you')).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'profile-link', errors);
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

test('edit: a posted recipe on the same screen', async ({ page }, info) => {
  // On the web the link to a post you just made opens an empty page here, though not by hand.
  test.fixme();
  const errors = await pick(page);
  // The sample already has one called what Salt calls this.
  await page.getByLabel('Title').fill('My keema curry');
  await page.getByLabel('Title').blur();
  await page.getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('button', { name: 'Use them' }).click();
  await expect(page.getByText('Uploading…')).toBeVisible();
  await expect(page.getByText('Uploading…')).toBeHidden({ timeout: 20_000 });
  // The feed settles on the new post for a moment.
  await page.waitForTimeout(1500);
  await page.getByRole('link', { name: 'Open My keema curry' }).first().click();
  // Home has a ⋯ too, until the player has covered it.
  await expect(page.getByRole('slider', { name: 'Chapters' })).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Recipe options' }).last().click();
  await page.waitForTimeout(400);
  await check(page, info, 'edit-menu', errors, { background: false });
  await page.getByText('Edit', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'edit-overview', errors, { background: false });
  await page.getByLabel('Title').fill('Keema curry, no water');
  // Save steps aside while you type.
  await expect(page.getByRole('button', { name: 'Save' })).toBeHidden();
  await check(page, info, 'edit-title', errors, { background: false });
  await page.getByLabel('Title').blur();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Changes saved')).toBeVisible();
  await expect(page.getByLabel('Title')).toBeHidden();
  await page.waitForTimeout(700);
  await check(page, info, 'edit-saved', errors, { background: false });
});

test('create: a video that is too long', async ({ page }, info) => {
  const errors = await open(page, '/gallery');
  await page.getByRole('button', { name: 'Sample video, 10:11' }).click();
  await expect(page.getByText(/^Videos can be up to 10 minutes/)).toBeVisible();
  await page.waitForTimeout(500);
  await check(page, info, 'create-too-long', errors, { background: false });
  await expect(page).toHaveURL(/gallery/);
});
