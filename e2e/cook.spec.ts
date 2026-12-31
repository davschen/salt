import { expect, test, type Page } from '@playwright/test';

import { check, open } from './visual';

test('cook: a step and the finish view', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-gnocchi');
  await expect(page.getByRole('button', { name: 'Go to step 1' })).toBeVisible();
  await check(page, info, 'cook-overview', errors, { background: false });
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await check(page, info, 'cook-step', errors, { background: false });

  await page.getByRole('button', { name: 'Full screen' }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'cook-full', errors, { background: false });
  const { width, height } = page.viewportSize()!;
  // Dragged down it comes loose, and flies home.
  await page.mouse.move(width / 2, height / 3);
  await page.mouse.down();
  await page.mouse.move(width / 2, height / 3 + 40, { steps: 4 });
  await page.mouse.move(width / 2 + 10, height / 3 + 220, { steps: 8 });
  await check(page, info, 'cook-loose', errors, { background: false });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Leave full screen' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Overview' })).toBeVisible();

  for (let i = 0; i < 4; i += 1)
    await page.getByRole('button', { name: `Finish step ${i + 1}` }).click();
  await expect(page.getByText('Step 5 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Overview' }).click();
  await page.waitForTimeout(400);
  await check(page, info, 'cook-overview-started', errors, { background: false });
  await page.getByRole('button', { name: 'Back to step 5' }).last().click();
  await page.getByRole('button', { name: 'Finish cooking' }).click();

  await expect(page.getByText(/How did yours\sturn out|Be the first to\sshow/)).toBeVisible();
  await check(page, info, 'cook-finish', errors, { background: false });
});

test('cook: a recipe with waits says how long it takes', async ({ page }, info) => {
  const errors = await open(page, '/cook/r-focaccia');
  await expect(page.getByText('6 steps · 6h 55m')).toBeVisible();
  await check(page, info, 'cook-timed-overview', errors, { background: false });
});

test('cook: timers, from starting one to it being done', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T15:00:00') });
  const errors = await open(page, '/cook/r-focaccia');
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await check(page, info, name, errors, { background: false });
  };
  await page.getByRole('button', { name: 'Start now' }).click();
  await shot('timer-ready');
  await page.getByRole('button', { name: /^Rest until/ }).click();
  await expect(page.getByText('While you wait')).toBeVisible();
  await shot('timer-running');
  // Full width, less the screen's padding, as a timer and as a video.
  const card = page.getByTestId('cook-card');
  expect((await card.boundingBox())?.width).toBe(page.viewportSize()!.width - 40);
  await page.getByRole('button', { name: 'Show the video' }).click();
  await page.waitForTimeout(120);
  await page.screenshot({ path: info.outputPath(`timer-between-${info.project.name}.png`) });
  await page.waitForTimeout(700);
  expect((await card.boundingBox())?.width).toBe(page.viewportSize()!.width - 40);
  await shot('timer-video');
  await page.getByRole('button', { name: /^Dough, / }).click();
  await expect(page.getByRole('button', { name: 'Show the video' })).toBeVisible();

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
  // It goes to the step by itself.
  await expect(page.getByText('Step 1 of 6')).toBeVisible();
  await page.clock.runFor(1000);
  await shot('timer-done');
  await page.getByRole('button', { name: 'Next step, to look' }).click();
  await expect(page.getByText('Step 2 of 6')).toBeVisible();
  await shot('timer-done-pill');
  await page.getByRole('button', { name: 'Overview' }).click();
  await shot('timer-done-overview');
  await page.getByRole('button', { name: 'Back to step 4' }).last().click();
  // The Overview is back in its button first; the pill pulses, so it never stands still.
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Rest, done' }).click({ force: true });
  await page.getByRole('button', { name: '+1 min' }).click();
  await expect(page.getByRole('button', { name: 'Show the video' })).toBeVisible();
  await shot('timer-again');
});

test('cook: the overview while you cook is the timeline', async ({ page }, info) => {
  const now = new Date('2026-12-22T14:40:00').getTime();
  await page.clock.install({ time: now });
  const errors = await open(page, '/');
  await page.evaluate((at) => {
    const t = { id: '2-1', step: 2, round: 1, label: 'Dough', total: 2_700_000 };
    const timer = { ...t, endsAt: at + 1_450_000, notice: { title: '', body: '' } };
    const times = { '1-0': { worked: at - 9_000_000 }, '2-0': { worked: at - 4_000_000 } };
    const cook = { step: 2, rounds: { 2: 1 }, serves: 8, finished: [1], timers: [timer], at };
    const state = { cooks: { 'r-focaccia': { ...cook, times, readyAt: at + 15_600_000 } } };
    localStorage.setItem('salt.cooks', JSON.stringify({ state, version: 0 }));
  }, now);
  await page.goto('/cook/r-focaccia');
  await page.waitForTimeout(1200);
  await check(page, info, 'timeline-cooking', errors, { background: false });
  await page.getByRole('button', { name: 'Back to timer' }).click();
  await page.waitForTimeout(900);
  await check(page, info, 'timeline-timer', errors, { background: false });
  await page.goto('/profile');
  await page.waitForTimeout(1200);
  await check(page, info, 'timeline-bar', errors);
});

test('cook: a long wait says when it is ready', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T10:00:00') });
  const errors = await open(page, '/');
  await page.evaluate((at) => {
    const t = { id: '3-0', step: 3, round: 0, label: 'Dough', total: 4_500_000 };
    const timer = { ...t, endsAt: at + 4_200_000, notice: { title: '', body: '' } };
    const cook = { step: 3, rounds: {}, serves: 8, finished: [1, 2], timers: [timer], at };
    const state = { cooks: { 'r-focaccia': { ...cook, readyAt: null } } };
    localStorage.setItem('salt.cooks', JSON.stringify({ state, version: 0 }));
  }, new Date('2026-12-22T10:00:00').getTime());
  await page.goto('/cook/r-focaccia');
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Back to timer' }).click();
  await page.waitForTimeout(700);
  await check(page, info, 'timer-long', errors, { background: false });
});

test('cook: the Continue bar on the main pages', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T15:00:00') });
  const errors = await open(page, '/');
  const cook = {
    ...{ step: 3, rounds: {}, serves: 8, finished: [1, 2], timers: [] as object[] },
    ...{ readyAt: null, at: new Date('2026-12-22T14:50:00').getTime() },
  };
  const load = async (timers: object[], url: string) => {
    await page.evaluate(
      (state) => localStorage.setItem('salt.cooks', JSON.stringify({ state, version: 0 })),
      { cooks: { 'r-focaccia': { ...cook, timers } } },
    );
    await page.goto(url);
    await page.waitForTimeout(1500);
  };
  const timer = (step: number, round: number, ms: number, label: string) => ({
    ...{ id: 't', step, round, label, total: 45 * 60_000, notice: { title: '', body: '' } },
    endsAt: new Date('2026-12-22T15:00:00').getTime() + ms,
  });
  await load([], '/');
  await expect(page.getByText('Step 3 of 6')).toBeVisible();
  await check(page, info, 'bar-step', errors);
  await load([timer(1, 0, 20 * 60_000, 'Dough')], '/calendar');
  await check(page, info, 'bar-timer', errors);
  await load([timer(2, 1, -1000, 'Dough')], '/profile');
  await expect(page.getByText('Time to fold')).toBeVisible();
  await check(page, info, 'bar-done', errors);
  await page.getByRole('button', { name: /^Continue cooking/ }).click();
  await expect(page.getByText('Step 2 of 6')).toBeVisible();
});

test('cook: when it should be ready', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T20:00:00') });
  const errors = await open(page, '/cook/r-focaccia');
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await check(page, info, name, errors, { background: false });
  };
  await shot('ready-first');
  await page.locator('input[aria-label="Ready at"]').fill('19:15');
  await expect(page.getByText('7:15 PM')).toBeVisible();
  await page.getByText('Fourth fold').scrollIntoViewIfNeeded();
  await shot('ready-timeline');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  await expect(
    page.getByText(/^On your calendar. We’ll remind you tomorrow/).first(),
  ).toBeVisible();
  await shot('ready-added');
  await page.getByRole('button', { name: 'Start now' }).click();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Overview' }).click();
  await expect(page.getByText('Instead of tomorrow at 7:15 PM')).toBeVisible();
  await shot('ready-instead');
});

test('cook: a planned start: almost, late and missed', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T20:00:00') });
  const errors = await open(page, '/cook/r-focaccia');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  const go = async (path: string) => {
    await page.evaluate((to) => history.pushState({}, '', to), path);
    await page.evaluate(() => dispatchEvent(new PopStateEvent('popstate')));
  };
  await go('/');
  const at = async (time: string, name: string, says: string) => {
    await page.clock.setSystemTime(new Date(`2026-12-23T${time}`));
    await page.clock.runFor(31_000);
    await page.waitForTimeout(900);
    await expect(page.getByText(says, { exact: true })).toBeVisible();
    await check(page, info, name, errors);
  };
  await at('11:30:00', 'start-soon', 'Start by 12:00 PM');
  await at('11:48:05', 'start-almost', 'Start in 12 min');
  await at('13:00:00', 'start-late', 'Running late');
  await at('13:30:00', 'start-missed', 'You missed the start');
  // The bar: the drawer, right over Home.
  await page.getByRole('button', { name: /^You missed the start/ }).click();
  await expect(page.getByText('You missed the start. Tap a new day')).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'missed-from-bar', errors, { background: false });
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('button', { name: /^You missed the start/ })).toBeVisible();
  // Cook mode, from the recipe or the calendar.
  await go('/cook/r-focaccia');
  await expect(page.getByText('Missed', { exact: true })).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'missed-overview', errors, { background: false });
  await page.getByText('Serves', { exact: true }).hover();
  await page.mouse.wheel(0, 420);
  await page.waitForTimeout(500);
  await check(page, info, 'missed-steps', errors, { background: false });
  await page.getByRole('button', { name: 'Reschedule' }).click();
  await expect(page.getByText('You missed the start. Tap a new day')).toBeVisible();
  await page.waitForTimeout(700);
  await check(page, info, 'missed-drawer', errors, { background: false });
  await page.getByRole('button', { name: /^Thu, Dec 24/ }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.waitForTimeout(700);
  await expect(page.getByText('On your calendar', { exact: true })).toBeVisible();
  await check(page, info, 'missed-moved', errors, { background: false });
});

test('cook: ready days ahead', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T14:00:00') });
  const errors = await open(page, '/cook/r-pizza');
  await page.locator('input[aria-label="Start at"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await check(page, info, 'ready-days', errors, { background: false });
  await page.locator('input[aria-label="Start at"]').fill('20:00');
  await expect(page.getByText('8:00 PM')).toBeVisible();
});

test('calendar: a 72-hour pizza starts days before', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-22T12:00:00') });
  const errors = await open(page, '/recipe/r-pizza');
  await page
    .getByRole('button', { name: /calendar/i })
    .first()
    .click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /^Thu, Dec 24/ }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'plan-cant', errors, { background: false });
  await page.getByRole('button', { name: /^Sat, Dec 26/ }).click();
  await page.waitForTimeout(500);
  await check(page, info, 'plan-saturday', errors, { background: false });
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.evaluate(() => history.pushState({}, '', '/calendar'));
  await page.evaluate(() => dispatchEvent(new PopStateEvent('popstate')));
  await page.waitForTimeout(1200);
  // First: the week lays its words out once more, unseen, to know its height.
  await expect(page.getByText('Start 72-hour pizza').first()).toBeVisible();
  await check(page, info, 'plan-calendar', errors, { background: false });
  // Scrolled, a day's cards fade out under its date.
  await page.getByText('Start 72-hour pizza').first().hover();
  await page.mouse.wheel(0, 30);
  await page.waitForTimeout(300);
  await check(page, info, 'plan-scrolled', errors, { background: false });
});

test('comments on a step, and an answer for subscribers', async ({ page }, info) => {
  const errors = await open(page, '/recipe/r-cake');
  await page.getByRole('button', { name: 'Comments' }).first().click();
  await expect(page.getByText('Ana answered')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'comments-locked', errors, { background: false });
  await page.goto('/cook/r-gnocchi');
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await page.waitForTimeout(800);
  const down = () =>
    page.getByRole('button', { name: 'Finish step 1' }).evaluate(() => {
      for (const e of document.querySelectorAll('div'))
        if (getComputedStyle(e).overflowY === 'auto') e.scrollTop = 999;
    });
  await down();
  await page.waitForTimeout(200);
  await check(page, info, 'talk-none', errors, { background: false });
  await page.getByRole('button', { name: 'Ask about this step' }).click();
  await page.getByPlaceholder('Ask, or share a tip').fill('Can I use pork shoulder?');
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('1 comment on step 1')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'comments-step', errors, { background: false });
  await page.mouse.click(195, 60);
  await page.waitForTimeout(600);
  await down();
  await page.waitForTimeout(200);
  await check(page, info, 'comments-count', errors, { background: false });
  // Its creator's answer, for someone who doesn't subscribe.
  await page.goto('/cook/r-cake');
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await page.waitForTimeout(800);
  await expect(page.getByText('Ana answered')).toBeVisible();
  await down();
  await page.waitForTimeout(200);
  await check(page, info, 'talk-locked', errors, { background: false });
  await page.getByRole('button', { name: /^Ana answered/ }).click();
  await expect(page.getByText('Subscribers can ask and answer about a step')).toBeVisible();
  await page.waitForTimeout(600);
  await check(page, info, 'comments-step-locked', errors, { background: false });
});

/** What you see of the list under a row, each frame from the tap on: its height, cut off where the page ends. */
const unrolls = (page: Page, name: RegExp) =>
  page.getByRole('button', { name }).evaluate(async (row) => {
    const list = row.nextElementSibling!;
    let scroller = row.parentElement!;
    while (!/auto|scroll/.test(getComputedStyle(scroller).overflowY))
      scroller = scroller.parentElement!;
    const seen = () => {
      const { top, bottom } = list.getBoundingClientRect();
      return Math.min(bottom, scroller.getBoundingClientRect().bottom) - top;
    };
    const heights = [seen()];
    (row as HTMLElement).click();
    const from = performance.now();
    while (performance.now() - from < 600) {
      await new Promise(requestAnimationFrame);
      heights.push(seen());
    }
    const changed = heights.flatMap((h, i) => (i > 0 && h !== heights[i - 1] ? [i] : []));
    return { first: changed[0], frames: changed.length, most: Math.max(...heights), heights };
  });

test('cook: the ingredients roll out where you see it', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await open(page, '/cook/r-gnocchi');
  for (const cooking of [false, true]) {
    if (cooking) {
      await page.evaluate((at) => {
        const cook = {
          step: 2,
          rounds: {},
          serves: 4,
          finished: [1],
          timers: [],
          readyAt: null,
          at,
        };
        const state = { cooks: { 'r-gnocchi': cook } };
        localStorage.setItem('salt.cooks', JSON.stringify({ state, version: 0 }));
      }, Date.now());
      await page.goto('/cook/r-gnocchi');
    }
    await page.waitForTimeout(2500);
    for (const way of ['open', 'close']) {
      const saw = await unrolls(page, /ingredients$/);
      expect(saw.first, 'moves within 3 frames').toBeLessThanOrEqual(3);
      expect(saw.frames, 'over at least 12').toBeGreaterThanOrEqual(way === 'open' ? 12 : 9);
      await page.waitForTimeout(500);
    }
  }
});

test('cook: a new step’s words start at the top', async ({ page }) => {
  await open(page, '/cook/r-gnocchi');
  await page.getByRole('button', { name: 'Go to step 1' }).click();
  await page.waitForTimeout(900);
  const words = (step: number) =>
    page.getByText(`Step ${step} of 5`).evaluate((label, down) => {
      let page = label.parentElement!;
      while (!/auto|scroll/.test(getComputedStyle(page).overflowY)) page = page.parentElement!;
      if (down) page.scrollTop = 80;
      return page.scrollTop;
    }, step === 1);
  expect(await words(1)).toBeGreaterThan(20);
  await page.getByRole('button', { name: 'Finish step 1' }).click();
  await page.waitForTimeout(900);
  expect(await words(2)).toBe(0);
});
