import { expect, type Page, type TestInfo } from '@playwright/test';

/** Background fill of each theme (tokens.css --color-background). */
const BACKGROUND = { light: 'rgb(244, 236, 224)', dark: 'rgb(26, 22, 19)' };

/** Opens a URL and collects page errors; call `check` after interacting. */
export async function open(page: Page, url: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  return errors;
}

/**
 * Visual correctness for the screen as it is now, saved as a screenshot for review:
 * - no page errors
 * - nothing wider than the screen (no horizontal scroll)
 * - every visible button is at least 30pt in both directions (badges and glass buttons are 30)
 * - every visible button has an accessible name
 * - the page background is the theme's background token (skip with { background: false } for
 *   screens on video, and while a sheet's scrim covers the page)
 */
export async function check(
  page: Page,
  info: TestInfo,
  name: string,
  errors: string[],
  // allowUnnamed: buttons drawn by the navigation library's web header (the native search
  // field's web stand-in has no label); the app itself never has unnamed buttons.
  { background = true, allowUnnamed = 0 } = {},
) {
  expect(errors, 'page errors').toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, 'horizontal overflow (px)').toBeLessThanOrEqual(0);

  const buttons = await page.getByRole('button').all();
  let unnamed = 0;
  for (const button of buttons) {
    if (!(await button.isVisible())) continue;
    const box = await button.boundingBox();
    const label = (await button.getAttribute('aria-label')) ?? (await button.innerText()).trim();
    if (label === '' && unnamed++ < allowUnnamed) continue;
    expect(label, 'button without a name').not.toBe('');
    if (box && box.width > 0) {
      expect(Math.min(box.width, box.height), `tap target "${label}"`).toBeGreaterThanOrEqual(30);
    }
  }

  if (background) {
    const theme = info.project.name as 'light' | 'dark';
    const bg = await page.evaluate(() => {
      const el = document.elementFromPoint(window.innerWidth / 2, 2);
      let node: Element | null = el;
      while (node) {
        const color = getComputedStyle(node).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') return color;
        node = node.parentElement;
      }
      return '';
    });
    expect(bg, 'page background').toBe(BACKGROUND[theme]);
  }

  await page.screenshot({ path: info.outputPath(`${name}-${info.project.name}.png`) });
}

/** As if "Your page is live" had come up before: posting a first recipe leaves you on Home. */
export const pageWasLive = (page: Page) =>
  page.addInitScript(() =>
    localStorage.setItem('salt.pageLive', '{"state":{"seen":["c-you"]},"version":0}'),
  );
